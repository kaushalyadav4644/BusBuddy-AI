
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import {
  BusFront,
  Navigation,
  MapPin,
  Clock,
  Gauge,
  RefreshCw,
  AlertCircle,
  ArrowLeft,
  Search,
  Wifi,
  WifiOff,
  Timer,
  CheckCircle,
} from "lucide-react";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";

import L from "leaflet";

import "leaflet/dist/leaflet.css";
import api from "../services/api";
import "./LiveTracking.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

const busIcon = new L.DivIcon({
  className: "bus-map-marker",
  html: `
    <div style="
      background:#2563eb;
      color:white;
      width:42px;
      height:42px;
      display:flex;
      align-items:center;
      justify-content:center;
      border-radius:50%;
      border:3px solid white;
      box-shadow:0 3px 12px rgba(0,0,0,.25);
    ">
      <span style="font-size:22px">🚌</span>
    </div>
  `,
  iconSize: [42, 42],
  iconAnchor: [21, 21],
});

const formatDateTime = (date) => {
  if (!date) return "Unavailable";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Unavailable";
  }

  return parsed.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const formatETA = (date) => {
  if (!date) return "Unavailable";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Unavailable";
  }

  return parsed.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

// ========================================
// MAP AUTO RECENTER
// ========================================

function MapRecenter({ latitude, longitude }) {
  const map = useMap();

  useEffect(() => {
    if (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude)
    ) {
      map.setView([latitude, longitude], map.getZoom(), {
        animate: true,
      });
    }
  }, [latitude, longitude, map]);

  return null;
}

// ========================================
// MAIN COMPONENT
// ========================================

function LiveTracking() {
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const initialBookingId = queryParams.get("bookingId") || "";

  const [busId, setBusId] = useState("");
  const [bookingId, setBookingId] = useState(initialBookingId);

  const [bus, setBus] = useState(null);
  const [locationData, setLocationData] = useState(null);
  const [etaData, setEtaData] = useState(null);

  const [loading, setLoading] = useState(false);
  const [etaLoading, setEtaLoading] = useState(false);
  const [error, setError] = useState("");

  const [socketConnected, setSocketConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const socketRef = useRef(null);
  const selectedBusRef = useRef("");
  const bookingIdRef = useRef(initialBookingId);

  const token = sessionStorage.getItem("busbuddy-token");

  // ========================================
  // HANDLE UNAUTHORIZED ACCESS
  // ========================================

  const handleUnauthorized = useCallback(
    (err) => {
      if (err.response?.status === 401) {
        sessionStorage.removeItem("busbuddy-token");
        sessionStorage.removeItem("busbuddy-user");
        navigate("/login");
        return true;
      }

      return false;
    },
    [navigate]
  );

  // ========================================
  // FETCH BUS LOCATION
  // ========================================

  const fetchBusLocation = useCallback(
    async (selectedBusId) => {
      if (!selectedBusId) return null;

      try {
        const response = await api.get(
          `/tracking/${selectedBusId}/current`
        );

        const data = response.data;

        setBus(data.bus || null);
        setLocationData(data.location || null);
        setLastUpdated(new Date());
        setError("");

        return data;
      } catch (err) {
        if (handleUnauthorized(err)) return null;

        setError(
          err.response?.data?.message ||
            "Unable to fetch bus location."
        );

        return null;
      }
    },
    [handleUnauthorized]
  );

  // ========================================
  // FETCH BOOKING ETA
  // ========================================

  const fetchETA = useCallback(
    async (selectedBookingId) => {
      if (!selectedBookingId) return null;

      try {
        setEtaLoading(true);

        const response = await api.get(
          `/tracking/booking/${selectedBookingId}/eta`
        );

        const data = response.data;

        setEtaData(data);

        if (data.bus?.id) {
          const selectedBusId = String(data.bus.id);

          selectedBusRef.current = selectedBusId;
          setBusId(selectedBusId);

          // Fetch location immediately instead of waiting
          // for the next 30-second polling interval.
          await fetchBusLocation(selectedBusId);
        }

        return data;
      } catch (err) {
        if (handleUnauthorized(err)) return null;

        setEtaData(null);

        setError(
          err.response?.data?.message ||
            "Unable to calculate the estimated arrival time."
        );

        return null;
      } finally {
        setEtaLoading(false);
      }
    },
    [handleUnauthorized, fetchBusLocation]
  );

  // ========================================
  // AUTOMATIC BOOKING TRACKING
  // ========================================

  useEffect(() => {
    if (!initialBookingId) return;

    bookingIdRef.current = initialBookingId;
    setBookingId(initialBookingId);

    fetchETA(initialBookingId);
  }, [initialBookingId, fetchETA]);

  // ========================================
  // MANUAL BUS SEARCH
  // ========================================

  const handleSearch = async (event) => {
    event.preventDefault();

    const selectedBusId = busId.trim();

    if (!/^[a-fA-F0-9]{24}$/.test(selectedBusId)) {
      setError("Please enter a valid 24-character Bus ID.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setEtaData(null);
      setBookingId("");
      bookingIdRef.current = "";

      selectedBusRef.current = selectedBusId;

      const data = await fetchBusLocation(selectedBusId);

      if (data) {
        setBusId(selectedBusId);
      }
    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // SOCKET.IO CONNECTION
  // ========================================

  useEffect(() => {
    if (!token) return;

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketConnected(true);

      const selectedBusId = selectedBusRef.current;

      if (selectedBusId) {
        socket.emit("bus:join", selectedBusId);
      }
    });

    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    socket.on("connect_error", () => {
      setSocketConnected(false);
    });

    socket.on("bus:location", (payload) => {
      if (
        !payload?.busId ||
        String(payload.busId) !== selectedBusRef.current
      ) {
        return;
      }

      setLocationData((previous) => ({
        ...previous,
        ...payload,
      }));

      setLastUpdated(new Date());

      if (bookingIdRef.current) {
        fetchETA(bookingIdRef.current);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [token, fetchETA]);

  // ========================================
  // JOIN BUS ROOM WHEN BUS ID CHANGES
  // ========================================

  useEffect(() => {
    if (!busId || !socketRef.current?.connected) return;

    socketRef.current.emit("bus:join", busId);
  }, [busId]);

  // ========================================
  // PERIODIC ETA AND GPS REFRESH
  // ========================================

  useEffect(() => {
    if (!busId) return;

    const interval = setInterval(() => {
      fetchBusLocation(busId);

      if (bookingIdRef.current) {
        fetchETA(bookingIdRef.current);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [busId, fetchBusLocation, fetchETA]);

  // ========================================
  // MANUAL REFRESH
  // ========================================

  const handleRefresh = async () => {
    if (bookingId) {
      await fetchETA(bookingId);
    } else if (busId) {
      await fetchBusLocation(busId);
    }
  };

  // ========================================
  // GPS STATUS
  // ========================================

  const gpsStatus =
    locationData?.status ||
    etaData?.gps?.status ||
    "no_signal";

  const gpsLabels = {
    live: "GPS Live",
    delayed: "GPS Delayed",
    offline: "GPS Offline",
    no_signal: "No GPS Signal",
  };

  // ========================================
  // ETA DISPLAY STATUS
  // ========================================

  const etaStatus = etaData?.status;

  const isNotStarted = etaStatus === "not_started";
  const isScheduleElapsed = etaStatus === "schedule_elapsed";

  const etaAvailable =
    !isNotStarted &&
    !isScheduleElapsed &&
    Boolean(etaData?.eta?.estimatedArrivalAt);

  const remainingMinutes = etaData?.eta?.remainingMinutes;

  const minutesUntilDeparture =
    etaData?.schedule?.minutesUntilDeparture;

  // ========================================
  // MAIN PAGE
  // ========================================

  return (
    <div className="live-tracking-page">

      <header className="tracking-header">
        <button
          className="tracking-back-button"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft size={18} />
          Back
        </button>

        <div className="tracking-header-title">
          <BusFront size={27} />
          <div>
            <h1>Live Bus Tracking</h1>
            <p>BusBuddy AI GPS and ETA prediction</p>
          </div>
        </div>

        <div className="tracking-connection">
          {socketConnected ? (
            <>
              <Wifi size={17} />
              Connected
            </>
          ) : (
            <>
              <WifiOff size={17} />
              Reconnecting
            </>
          )}
        </div>
      </header>

      <main className="tracking-content">

        {/* SEARCH */}

        <section className="tracking-search-card">
          <h2>
            <Search size={20} />
            Find Your Bus
          </h2>

          <form onSubmit={handleSearch}>
            <input
              type="text"
              placeholder="Enter Bus MongoDB ID"
              value={busId}
              onChange={(event) => setBusId(event.target.value)}
              disabled={Boolean(bookingId)}
            />

            <button type="submit" disabled={loading}>
              <Search size={17} />
              {loading ? "Searching..." : "Track Bus"}
            </button>
          </form>

          {bookingId && (
            <p className="tracking-booking-info">
              <CheckCircle size={16} />
              Tracking your booked bus automatically.
            </p>
          )}

          {error && (
            <div className="tracking-error">
              <AlertCircle size={18} />
              {error}
            </div>
          )}
        </section>

        {/* BUS INFORMATION */}

        {bus && (
          <section className="tracking-bus-card">
            <div className="tracking-bus-icon">
              <BusFront size={28} />
            </div>

            <div>
              <span>BUS NUMBER</span>
              <h2>{bus.busNumber || "Bus"}</h2>
              <p>{bus.operator || "Bus Operator"}</p>
            </div>

            <div className={`tracking-gps-badge gps-${gpsStatus}`}>
              <span></span>
              {gpsLabels[gpsStatus] || gpsLabels.no_signal}
            </div>
          </section>
        )}

        {/* ETA PREDICTION */}

        {bookingId && (
          <section className="eta-prediction-card">
            <div className="eta-card-heading">
              <div>
                <span className="eta-overline">
                  BUSBUDDY AI
                </span>
                <h2>
                  <Timer size={23} />
                  Estimated Arrival
                </h2>
              </div>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={etaLoading}
                className="eta-refresh-button"
                aria-label="Refresh ETA"
              >
                <RefreshCw
                  size={18}
                  className={etaLoading ? "tracking-spin" : ""}
                />
              </button>
            </div>

            {etaLoading && !etaData ? (
              <p className="eta-loading">
                Calculating estimated arrival...
              </p>
            ) : etaData ? (
              <>
                {/* BEFORE DEPARTURE */}

                {isNotStarted ? (
                  <div className="eta-unavailable">
                    <Clock size={23} />

                    <strong>Bus has not departed yet</strong>

                    <p>
                      Scheduled departure:{" "}
                      {formatDateTime(
                        etaData.schedule?.departureAt
                      )}
                    </p>

                    {Number.isFinite(minutesUntilDeparture) && (
                      <span>
                        Departure in {minutesUntilDeparture} minutes
                      </span>
                    )}

                    <p>
                      Scheduled arrival:{" "}
                      {formatDateTime(
                        etaData.schedule?.arrivalAt
                      )}
                    </p>
                  </div>
                ) : isScheduleElapsed ? (
                  <div className="eta-unavailable">
                    <AlertCircle size={21} />
                    <strong>
                      Scheduled arrival time has passed
                    </strong>
                    <p>{etaData.message}</p>

                    <span>
                      Scheduled arrival:{" "}
                      {formatDateTime(
                        etaData.schedule?.arrivalAt
                      )}
                    </span>
                  </div>
                ) : etaAvailable ? (
                  <div className="eta-main-value">
                    <div>
                      <span>ARRIVAL TIME</span>
                      <strong>
                        {formatETA(
                          etaData.eta.estimatedArrivalAt
                        )}
                      </strong>
                    </div>

                    <div className="eta-remaining">
                      <Clock size={21} />
                      <strong>
                        {remainingMinutes} min
                      </strong>
                      <span>remaining</span>
                    </div>
                  </div>
                ) : (
                  <div className="eta-unavailable">
                    <AlertCircle size={21} />
                    <strong>ETA unavailable</strong>
                    <p>{etaData.message}</p>
                  </div>
                )}

                {/* ROUTE */}

                <div className="eta-route-info">
                  <div>
                    <MapPin size={17} />
                    <span>
                      {etaData.route?.source || "Source"}
                    </span>
                  </div>

                  <span className="eta-route-arrow">→</span>

                  <div>
                    <MapPin size={17} />
                    <span>
                      {etaData.route?.destination || "Destination"}
                    </span>
                  </div>
                </div>

                {/* ETA DETAILS */}

                <div className="eta-details-grid">
                  <div>
                    <span>Prediction method</span>
                    <strong>
                      {etaData.eta?.method ===
                      "gps_speed_adjusted_schedule"
                        ? "GPS adjusted"
                        : "Scheduled estimate"}
                    </strong>
                  </div>

                  <div>
                    <span>Confidence</span>
                    <strong>
                      {etaData.eta?.confidence || "Low"}
                    </strong>
                  </div>

                  <div>
                    <span>GPS status</span>
                    <strong>
                      {gpsLabels[etaData.gps?.status] ||
                        "Unavailable"}
                    </strong>
                  </div>

                  <div>
                    <span>Last GPS update</span>
                    <strong>
                      {etaData.gps?.recordedAt
                        ? formatDateTime(
                            etaData.gps.recordedAt
                          )
                        : "Unavailable"}
                    </strong>
                  </div>
                </div>

                <p className="eta-disclaimer">
                  {etaData.message} This is an estimate based on
                  available schedule and GPS data, not a guaranteed
                  arrival time.
                </p>
              </>
            ) : (
              <p className="eta-loading">
                ETA information is currently unavailable.
              </p>
            )}
          </section>
        )}

        {/* GPS STATISTICS */}

        {locationData && (
          <section className="tracking-stats-grid">
            <div className="tracking-stat-card">
              <Gauge size={22} />
              <span>Current Speed</span>
              <strong>
                {locationData.speed ?? 0} km/h
              </strong>
            </div>

            <div className="tracking-stat-card">
              <Clock size={22} />
              <span>Last Update</span>
              <strong>
                {locationData.recordedAt
                  ? formatDateTime(locationData.recordedAt)
                  : "Unavailable"}
              </strong>
            </div>

            <div className="tracking-stat-card">
              <Navigation size={22} />
              <span>GPS Accuracy</span>
              <strong>
                {locationData.accuracy != null
                  ? `${locationData.accuracy} m`
                  : "Unavailable"}
              </strong>
            </div>

            <div className="tracking-stat-card">
              <RefreshCw size={22} />
              <span>Connection</span>
              <strong>
                {socketConnected ? "Connected" : "Disconnected"}
              </strong>
            </div>
          </section>
        )}

        {/* MAP */}

        {locationData?.latitude != null &&
          locationData?.longitude != null && (
            <section className="tracking-map-card">
              <div className="tracking-map-heading">
                <h2>
                  <MapPin size={21} />
                  Bus Live Location
                </h2>

                <span>
                  Updated{" "}
                  {lastUpdated
                    ? lastUpdated.toLocaleTimeString("en-IN")
                    : "—"}
                </span>
              </div>

              <MapContainer
                center={[
                  Number(locationData.latitude),
                  Number(locationData.longitude),
                ]}
                zoom={14}
                scrollWheelZoom
                className="tracking-map"
              >
                <MapRecenter
                  latitude={Number(locationData.latitude)}
                  longitude={Number(locationData.longitude)}
                />

                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <Marker
                  position={[
                    Number(locationData.latitude),
                    Number(locationData.longitude),
                  ]}
                  icon={busIcon}
                >
                  <Popup>
                    <strong>
                      {bus?.busNumber || "Bus"}
                    </strong>
                    <br />
                    Speed: {locationData.speed ?? 0} km/h
                  </Popup>
                </Marker>
              </MapContainer>
            </section>
          )}

        {/* LOCATION DETAILS */}

        {locationData && (
          <section className="tracking-location-details">
            <h2>Location Details</h2>

            <div>
              <span>Latitude</span>
              <strong>{locationData.latitude}</strong>
            </div>

            <div>
              <span>Longitude</span>
              <strong>{locationData.longitude}</strong>
            </div>

            <div>
              <span>Bus ID</span>
              <strong>{busId}</strong>
            </div>

            <div>
              <span>GPS status</span>
              <strong>
                {gpsLabels[gpsStatus] || "Unavailable"}
              </strong>
            </div>
          </section>
        )}

        {/* EMPTY STATE */}

        {!bus && !loading && !bookingId && (
          <div className="tracking-empty">
            <BusFront size={48} />
            <h2>Track Your Bus</h2>
            <p>
              Enter a bus ID above or open tracking from one of
              your confirmed bookings.
            </p>
          </div>
        )}

      </main>
    </div>
  );
}

export default LiveTracking;
