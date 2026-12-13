
import { useEffect, useMemo, useState } from "react";

import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Popup,
  useMap
} from "react-leaflet";

import {
  Play,
  Pause,
  RotateCcw,
  Route,
  Clock,
  CalendarDays,
  Search,
  Gauge,
  MapPin
} from "lucide-react";

import api from "../services/api";

import "leaflet/dist/leaflet.css";
import "./RoutePlayback.css";

const DEFAULT_CENTER = [11.0168, 76.9558];
const MAX_HISTORY_POINTS = 1000;

// India timezone date boundaries
const getIndiaDateBoundary = (date, end = false) => {
  if (!date) return null;

  const time = end ? "23:59:59.999" : "00:00:00.000";

  return new Date(
    `${date}T${time}+05:30`
  ).toISOString();
};

// Automatically fit map to GPS history
function FitHistoryBounds({ locations }) {
  const map = useMap();

  useEffect(() => {
    if (!locations.length) return;

    const bounds = locations.map((point) => [
      Number(point.latitude),
      Number(point.longitude)
    ]);

    if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    } else {
      map.fitBounds(bounds, {
        padding: [40, 40]
      });
    }
  }, [locations, map]);

  return null;
}

function RoutePlayback({ busId }) {
  const [locations, setLocations] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  const [appliedDates, setAppliedDates] = useState({
    from: "",
    to: ""
  });

  // ==========================================
  // FETCH GPS HISTORY
  // ==========================================

  useEffect(() => {
    if (!busId) {
      setLocations([]);
      setSelectedIndex(0);
      setPlaying(false);
      return;
    }

    let cancelled = false;

    const fetchHistory = async () => {
      setLoading(true);
      setError("");
      setLocations([]);
      setSelectedIndex(0);
      setPlaying(false);

      try {
        const params = {
          limit: MAX_HISTORY_POINTS
        };

        if (appliedDates.from) {
          params.from = getIndiaDateBoundary(
            appliedDates.from
          );
        }

        if (appliedDates.to) {
          params.to = getIndiaDateBoundary(
            appliedDates.to,
            true
          );
        }

        const response = await api.get(
          `/tracking/${busId}/history`,
          { params }
        );

        if (cancelled) return;

        const points = Array.isArray(response.data?.locations)
          ? response.data.locations
          : [];

        // Validate GPS coordinates
        const validPoints = points.filter((point) => {
          const latitude = Number(point.latitude);
          const longitude = Number(point.longitude);
          const timestamp = new Date(point.recordedAt);

          return (
            Number.isFinite(latitude) &&
            Number.isFinite(longitude) &&
            latitude >= -90 &&
            latitude <= 90 &&
            longitude >= -180 &&
            longitude <= 180 &&
            !Number.isNaN(timestamp.getTime())
          );
        });

        // Ensure chronological order
        validPoints.sort(
          (a, b) =>
            new Date(a.recordedAt).getTime() -
            new Date(b.recordedAt).getTime()
        );

        setLocations(validPoints);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
            "Unable to load GPS history."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchHistory();

    return () => {
      cancelled = true;
    };
  }, [busId, appliedDates]);

  // ==========================================
  // GPS PLAYBACK
  // ==========================================

  useEffect(() => {
    if (!playing || locations.length < 2) return;

    if (selectedIndex >= locations.length - 1) {
      setPlaying(false);
      return;
    }

    const timer = setTimeout(() => {
      setSelectedIndex((current) =>
        Math.min(current + 1, locations.length - 1)
      );
    }, 1000 / playbackSpeed);

    return () => clearTimeout(timer);
  }, [
    playing,
    selectedIndex,
    locations.length,
    playbackSpeed
  ]);

  // ==========================================
  // MAP COORDINATES
  // ==========================================

  const coordinates = useMemo(() => {
    return locations.map((point) => [
      Number(point.latitude),
      Number(point.longitude)
    ]);
  }, [locations]);

  const replayCoordinates = coordinates.slice(
    0,
    selectedIndex + 1
  );

  const selectedPoint = locations[selectedIndex];

  const startPoint = coordinates[0];

  const destinationPoint =
    coordinates.length > 1
      ? coordinates[coordinates.length - 1]
      : null;

  // ==========================================
  // FORMAT TIME
  // ==========================================

  const formatTime = (value) => {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Not available";
    }

    return date.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "medium"
    });
  };

  // ==========================================
  // DATE FILTER
  // ==========================================

  const handleFilter = (event) => {
    event.preventDefault();

    if (fromDate && toDate && fromDate > toDate) {
      setError("From Date cannot be later than To Date.");
      return;
    }

    setError("");
    setPlaying(false);
    setAppliedDates({
      from: fromDate,
      to: toDate
    });
  };

  const handleClear = () => {
    setPlaying(false);
    setFromDate("");
    setToDate("");
    setError("");

    setAppliedDates({
      from: "",
      to: ""
    });
  };

  // ==========================================
  // PLAYBACK CONTROLS
  // ==========================================

  const handlePlay = () => {
    if (locations.length < 2) return;

    if (selectedIndex >= locations.length - 1) {
      setSelectedIndex(0);
    }

    setPlaying(true);
  };

  const handlePause = () => {
    setPlaying(false);
  };

  const handleReset = () => {
    setPlaying(false);
    setSelectedIndex(0);
  };

  const handleSpeedChange = (event) => {
    setPlaybackSpeed(Number(event.target.value));
  };

  const handleSliderChange = (event) => {
    setPlaying(false);
    setSelectedIndex(Number(event.target.value));
  };

  if (!busId) return null;

  return (
    <section className="route-playback-card">

      {/* HEADER */}
      <div className="route-playback-heading">

        <div>
          <h2>
            <Route size={21} />
            GPS Route Playback
          </h2>

          <p>
            Review the previously recorded bus journey.
          </p>
        </div>

        <span className="route-playback-count">
          {locations.length} GPS points
        </span>

      </div>

      {/* DATE FILTERS */}
      <form
        className="route-playback-filters"
        onSubmit={handleFilter}
      >

        <div className="route-playback-date-field">

          <label htmlFor="playback-from">
            <CalendarDays size={15} />
            From Date
          </label>

          <input
            id="playback-from"
            type="date"
            value={fromDate}
            onChange={(event) =>
              setFromDate(event.target.value)
            }
          />

        </div>

        <div className="route-playback-date-field">

          <label htmlFor="playback-to">
            <CalendarDays size={15} />
            To Date
          </label>

          <input
            id="playback-to"
            type="date"
            min={fromDate || undefined}
            value={toDate}
            onChange={(event) =>
              setToDate(event.target.value)
            }
          />

        </div>

        <button
          type="submit"
          className="route-playback-filter-button"
          disabled={loading}
        >
          <Search size={16} />
          Filter
        </button>

        <button
          type="button"
          className="route-playback-clear-button"
          onClick={handleClear}
          disabled={loading}
        >
          Clear
        </button>

      </form>

      {/* LOADING */}
      {loading && (
        <p className="route-playback-message">
          Loading GPS history...
        </p>
      )}

      {/* ERROR */}
      {error && (
        <p className="route-playback-error">
          {error}
        </p>
      )}

      {/* EMPTY HISTORY */}
      {!loading && !error && locations.length === 0 && (
        <p className="route-playback-message">
          No saved GPS history is available for this date.
        </p>
      )}

      {/* MAP AND CONTROLS */}
      {locations.length > 0 && (
        <>

          {/* GPS MAP */}
          <div className="route-playback-map">

            <MapContainer
              center={coordinates[0] || DEFAULT_CENTER}
              zoom={13}
              scrollWheelZoom={true}
              className="route-playback-leaflet"
            >

              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <FitHistoryBounds locations={locations} />

              {/* COMPLETE ROUTE */}
              {coordinates.length > 1 && (
                <Polyline
                  positions={coordinates}
                  pathOptions={{
                    color: "#94a3b8",
                    weight: 5,
                    opacity: 0.55
                  }}
                />
              )}

              {/* PLAYED ROUTE */}
              {replayCoordinates.length > 1 && (
                <Polyline
                  positions={replayCoordinates}
                  pathOptions={{
                    color: "#2563eb",
                    weight: 6,
                    opacity: 1
                  }}
                />
              )}

              {/* START MARKER */}
              {startPoint && (
                <CircleMarker
                  center={startPoint}
                  radius={8}
                  pathOptions={{
                    color: "#ffffff",
                    weight: 2,
                    fillColor: "#16a34a",
                    fillOpacity: 1
                  }}
                >
                  <Popup>
                    <strong>Journey Start</strong>
                    <br />
                    {formatTime(locations[0]?.recordedAt)}
                  </Popup>
                </CircleMarker>
              )}

              {/* DESTINATION MARKER */}
              {destinationPoint && (
                <CircleMarker
                  center={destinationPoint}
                  radius={8}
                  pathOptions={{
                    color: "#ffffff",
                    weight: 2,
                    fillColor: "#dc2626",
                    fillOpacity: 1
                  }}
                >
                  <Popup>
                    <strong>Final Recorded Position</strong>
                    <br />
                    {formatTime(
                      locations[locations.length - 1]?.recordedAt
                    )}
                  </Popup>
                </CircleMarker>
              )}

              {/* CURRENT PLAYBACK POSITION */}
              {selectedPoint && (
                <CircleMarker
                  center={[
                    Number(selectedPoint.latitude),
                    Number(selectedPoint.longitude)
                  ]}
                  radius={9}
                  pathOptions={{
                    color: "#ffffff",
                    weight: 3,
                    fillColor: "#2563eb",
                    fillOpacity: 1
                  }}
                >
                  <Popup>
                    <strong>Current Playback Position</strong>
                    <br />
                    {formatTime(selectedPoint.recordedAt)}
                    <br />
                    Speed: {Number(selectedPoint.speed || 0).toFixed(1)} km/h
                  </Popup>
                </CircleMarker>
              )}

            </MapContainer>

            {/* MAP LEGEND */}
            <div className="route-playback-legend">

              <span>
                <i className="legend-start" />
                Start
              </span>

              <span>
                <i className="legend-current" />
                Current position
              </span>

              <span>
                <i className="legend-end" />
                Final recorded point
              </span>

            </div>

          </div>

          {/* PLAYBACK CONTROLS */}
          <div className="route-playback-controls">

            <div className="route-playback-buttons">

              <button
                type="button"
                onClick={handlePlay}
                disabled={locations.length < 2 || playing}
              >
                <Play size={17} />
                Play
              </button>

              <button
                type="button"
                onClick={handlePause}
                disabled={!playing}
              >
                <Pause size={17} />
                Pause
              </button>

              <button
                type="button"
                onClick={handleReset}
              >
                <RotateCcw size={17} />
                Reset
              </button>

            </div>

            {/* PLAYBACK SPEED */}
            <div className="route-playback-speed">

              <label htmlFor="playback-speed">
                <Gauge size={16} />
                Playback Speed
              </label>

              <select
                id="playback-speed"
                value={playbackSpeed}
                onChange={handleSpeedChange}
              >
                <option value={0.5}>0.5× Slow</option>
                <option value={1}>1× Normal</option>
                <option value={2}>2× Fast</option>
                <option value={4}>4× Very Fast</option>
              </select>

            </div>

            {/* PLAYBACK SLIDER */}
            <input
              type="range"
              min="0"
              max={Math.max(locations.length - 1, 0)}
              value={selectedIndex}
              onChange={handleSliderChange}
              aria-label="GPS route playback position"
            />

            {/* PLAYBACK INFORMATION */}
            <div className="route-playback-time">

              <span>
                Point {selectedIndex + 1} of {locations.length}
              </span>

              <span>
                <Clock size={14} />
                {formatTime(selectedPoint?.recordedAt)}
              </span>

            </div>

            {/* JOURNEY DETAILS */}
            <div className="route-playback-details">

              <div>
                <MapPin size={17} />
                <span>Start</span>
                <strong>
                  {locations[0]?.latitude?.toString() || "--"},
                  {" "}
                  {locations[0]?.longitude?.toString() || "--"}
                </strong>
              </div>

              <div>
                <MapPin size={17} />
                <span>Final recorded point</span>
                <strong>
                  {locations[locations.length - 1]?.latitude ?? "--"},
                  {" "}
                  {locations[locations.length - 1]?.longitude ?? "--"}
                </strong>
              </div>

            </div>

          </div>

        </>
      )}

    </section>
  );
}

export default RoutePlayback;
