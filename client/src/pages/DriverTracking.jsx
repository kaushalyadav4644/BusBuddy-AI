
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

import {
  Bus,
  MapPin,
  Navigation,
  Gauge,
  ShieldCheck,
  Play,
  Square,
  LogOut,
  Wifi,
  WifiOff,
  AlertCircle,
  LayoutDashboard,
  Route,
  Ticket,
  UserRound,
  Settings,
  X,
  Menu,
  QrCode,
  Users,
  Clock,
  Copy,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  Radio,
} from "lucide-react";

import "./DriverTracking.css";

const LOCATION_UPDATE_INTERVAL = 5000;
const BUS_ID_PATTERN = /^[a-fA-F0-9]{24}$/;

function DriverTracking() {
  const navigate = useNavigate();

  const [busId, setBusId] = useState("");
  const [sharing, setSharing] = useState(false);
  const [location, setLocation] = useState(null);
  const [speed, setSpeed] = useState(0);
  const [accuracy, setAccuracy] = useState(null);
  const [heading, setHeading] = useState(null);
  const [status, setStatus] = useState("Not sharing location");
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [starting, setStarting] = useState(false);
  const [permission, setPermission] = useState("unknown");
  const [sessionStartedAt, setSessionStartedAt] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [copied, setCopied] = useState(false);

  const watchIdRef = useRef(null);
  const lastSentRef = useRef(0);
  const requestInProgressRef = useRef(false);
  const busIdRef = useRef("");
  const activeRef = useRef(false);
  const latestPositionRef = useRef(null);

  // Keep browser internet status updated.
  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      setError("");
    };

    const handleOffline = () => {
      setOnline(false);
      setStatus("Internet connection unavailable");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Check location permission where the browser supports it.
  useEffect(() => {
    let permissionStatus;

    const checkPermission = async () => {
      try {
        if (!navigator.permissions?.query) return;

        permissionStatus = await navigator.permissions.query({
          name: "geolocation",
        });

        setPermission(permissionStatus.state);

        permissionStatus.onchange = () => {
          setPermission(permissionStatus.state);
        };
      } catch {
        setPermission("unknown");
      }
    };

    checkPermission();

    return () => {
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
    };
  }, []);

  // Sharing duration timer.
  useEffect(() => {
    if (!sharing || !sessionStartedAt) return;

    const updateDuration = () => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - sessionStartedAt) / 1000))
      );
    };

    updateDuration();

    const interval = setInterval(updateDuration, 1000);

    return () => clearInterval(interval);
  }, [sharing, sessionStartedAt]);

  const formatDuration = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    return [hours, minutes, remainingSeconds]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
  };

  const stopGPSWatcher = useCallback(() => {
    activeRef.current = false;

    if (
      watchIdRef.current !== null &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }

    watchIdRef.current = null;
    requestInProgressRef.current = false;
  }, []);

  // Send GPS coordinates to backend.
  const sendLocation = useCallback(async (position, selectedBusId) => {
    if (!activeRef.current || !selectedBusId) return;

    if (!navigator.onLine) {
      setStatus("Waiting for internet connection");
      return;
    }

    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;

    const speedKmh =
      position.coords.speed == null
        ? 0
        : Math.max(0, position.coords.speed * 3.6);

    const gpsAccuracy = position.coords.accuracy;
    const direction = position.coords.heading;

    const locationData = {
      latitude,
      longitude,
      speed: speedKmh,
      heading: direction == null ? 0 : direction,
      accuracy: gpsAccuracy,
    };

    setLocation({ latitude, longitude });
    setSpeed(Number(speedKmh.toFixed(1)));
    setAccuracy(Number(gpsAccuracy.toFixed(1)));
    setHeading(direction);

    const now = Date.now();

    if (
      now - lastSentRef.current < LOCATION_UPDATE_INTERVAL ||
      requestInProgressRef.current
    ) {
      return;
    }

    requestInProgressRef.current = true;

    try {
      await api.post(
        `/tracking/${selectedBusId}/location`,
        locationData
      );

      lastSentRef.current = Date.now();
      setLastUpdated(new Date());
      setStatus("GPS location sent successfully");
      setError("");
    } catch (err) {
      setStatus("Location update failed");

      setError(
        err.response?.data?.message ||
          "Could not send GPS location to the server."
      );
    } finally {
      requestInProgressRef.current = false;
    }
  }, []);

  // Handle GPS browser errors.
  const handleGPSError = useCallback((gpsError) => {
    const messages = {
      1: "Location permission denied. Allow location access in your browser.",
      2: "Your device could not determine its location. Check GPS settings.",
      3: "GPS request timed out. Please try again.",
    };

    setError(
      messages[gpsError.code] || "An unknown GPS error occurred."
    );

    setStatus("GPS unavailable");

    if (gpsError.code === 1) {
      setPermission("denied");
    }

    stopGPSWatcher();
    setSharing(false);
    setStarting(false);
  }, [stopGPSWatcher]);

  // Start GPS sharing.
  const handleGPSStart = () => {
    const selectedBusId = busId.trim();

    if (!selectedBusId) {
      setError("Please enter your assigned Bus ID.");
      return;
    }

    if (!BUS_ID_PATTERN.test(selectedBusId)) {
      setError("Please enter a valid 24-character MongoDB Bus ID.");
      return;
    }

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }

    if (!navigator.onLine) {
      setError("Connect to the internet before starting GPS sharing.");
      return;
    }

    stopGPSWatcher();

    setError("");
    setStarting(true);
    setStatus("Requesting GPS permission...");
    setLocation(null);
    setSpeed(0);
    setAccuracy(null);
    setHeading(null);
    setLastUpdated(null);
    setElapsedSeconds(0);

    lastSentRef.current = 0;
    busIdRef.current = selectedBusId;
    activeRef.current = true;

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (!activeRef.current) return;

        latestPositionRef.current = position;

        setSharing(true);
        setStarting(false);
        setPermission("granted");

        if (!sessionStartedAt) {
          setSessionStartedAt(Date.now());
        }

        sendLocation(position, busIdRef.current);
      },
      handleGPSError,
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 20000,
      }
    );

    watchIdRef.current = watchId;
  };

  // Stop GPS sharing.
  const handleGPSStop = () => {
    stopGPSWatcher();

    setSharing(false);
    setStarting(false);
    setStatus("Location sharing stopped");
    setSessionStartedAt(null);
    setElapsedSeconds(0);
  };

  // Retry GPS sharing.
  const handleRetry = () => {
    setError("");
    handleGPSStart();
  };

  // Copy current coordinates.
  const handleCopyCoordinates = async () => {
    if (!location) return;

    const coordinates = `${location.latitude}, ${location.longitude}`;

    try {
      await navigator.clipboard.writeText(coordinates);
      setCopied(true);

      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy coordinates. Check clipboard permission.");
    }
  };

  // Open current coordinates in Google Maps.
  const handleOpenMaps = () => {
    if (!location) return;

    const url = `https://www.google.com/maps?q=${location.latitude},${location.longitude}`;

    window.open(url, "_blank", "noopener,noreferrer");
  };

  // Logout.
  const handleLogout = () => {
    handleGPSStop();

    sessionStorage.removeItem("busbuddy-token");
    sessionStorage.removeItem("busbuddy-user");

    navigate("/login");
  };

  // Stop GPS watcher when leaving this page.
  useEffect(() => {
    return () => {
      stopGPSWatcher();
    };
  }, [stopGPSWatcher]);

  const getStatusClass = () => {
    if (error) return "error";
    if (starting) return "connecting";
    if (sharing && online) return "online";
    return "offline";
  };

  return (
    <div className="driver-page">
      {/* Sidebar */}
      <aside
        className={`driver-sidebar ${
          menuOpen ? "driver-sidebar-open" : ""
        }`}
      >
        <div className="driver-brand">
          <div className="driver-brand-icon">
            <Bus size={24} />
          </div>

          <div>
            <h2>
              BusBuddy <span>AI</span>
            </h2>
            <p>Driver Portal</p>
          </div>

          <button
            className="driver-close-menu"
            onClick={() => setMenuOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={21} />
          </button>
        </div>

        <div className="driver-menu-label">MENU</div>

        <nav className="driver-sidebar-nav">
          <Link
            to="/dashboard"
            className="driver-nav-link"
            onClick={() => setMenuOpen(false)}
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </Link>

          <Link
            to="/search-routes"
            className="driver-nav-link"
            onClick={() => setMenuOpen(false)}
          >
            <Route size={19} />
            <span>Find Routes</span>
          </Link>

          <Link
            to="/live-tracking"
            className="driver-nav-link"
            onClick={() => setMenuOpen(false)}
          >
            <Navigation size={19} />
            <span>Live Tracking</span>
          </Link>

          <Link
            to="/driver-tracking"
            className="driver-nav-link active"
            onClick={() => setMenuOpen(false)}
          >
            <MapPin size={19} />
            <span>Driver GPS</span>
          </Link>

          <Link
            to="/driver-scan"
            className="driver-nav-link"
            onClick={() => setMenuOpen(false)}
          >
            <QrCode size={19} />
            <span>Scan Passenger QR</span>
          </Link>

          <Link
            to="/driver-boarding"
            className="driver-nav-link"
            onClick={() => setMenuOpen(false)}
          >
            <Users size={19} />
            <span>Boarding Dashboard</span>
          </Link>

          <Link
            to="/my-bookings"
            className="driver-nav-link"
            onClick={() => setMenuOpen(false)}
          >
            <Ticket size={19} />
            <span>My Bookings</span>
          </Link>
        </nav>

        <div className="driver-menu-label account-menu-label">
          ACCOUNT
        </div>

        <nav className="driver-sidebar-nav">
          <Link
            to="/dashboard#profile"
            className="driver-nav-link"
            onClick={() => setMenuOpen(false)}
          >
            <UserRound size={19} />
            <span>My Profile</span>
          </Link>

          <Link
            to="/dashboard#settings"
            className="driver-nav-link"
            onClick={() => setMenuOpen(false)}
          >
            <Settings size={19} />
            <span>Settings</span>
          </Link>
        </nav>

        <div className="driver-sidebar-bottom">
          <div className="driver-sidebar-user">
            <div className="driver-user-avatar">
              <ShieldCheck size={19} />
            </div>

            <div className="driver-user-info">
              <strong>Driver Account</strong>
              <span>GPS Control Panel</span>
            </div>
          </div>

          <button className="driver-logout" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {menuOpen && (
        <div
          className="driver-sidebar-overlay"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Main content */}
      <main className="driver-main">
        <header className="driver-header">
          <div className="driver-header-left">
            <button
              className="driver-menu-button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu size={22} />
            </button>

            <div>
              <span className="driver-header-label">
                BUSBUDDY AI / DRIVER PORTAL
              </span>

              <h1>Driver GPS Dashboard</h1>

              <p>Share your actual phone location with passengers.</p>
            </div>
          </div>

          <div className={`driver-status ${getStatusClass()}`}>
            {sharing && online ? (
              <Wifi size={16} />
            ) : (
              <WifiOff size={16} />
            )}

            {starting
              ? "CONNECTING"
              : sharing && online
              ? "GPS ACTIVE"
              : "GPS INACTIVE"}
          </div>
        </header>

        {/* Welcome */}
        <section className="driver-welcome">
          <div>
            <h2>Start your journey tracking</h2>
            <p>
              Allow location access to send your bus's current
              coordinates to the BusBuddy AI server.
            </p>
          </div>

          <div className="driver-welcome-icon">
            <Navigation size={42} />
          </div>
        </section>

        {/* Internet and permission status */}
        <section className="driver-system-status">
          <div className={online ? "system-online" : "system-offline"}>
            {online ? <Wifi size={17} /> : <WifiOff size={17} />}
            <span>
              Internet: {online ? "Connected" : "Disconnected"}
            </span>
          </div>

          <div className="system-permission">
            <ShieldCheck size={17} />
            <span>
              GPS Permission:{" "}
              {permission === "granted"
                ? "Allowed"
                : permission === "denied"
                ? "Denied"
                : "Not checked"}
            </span>
          </div>
        </section>

        {/* GPS controls */}
        <section className="driver-control-card">
          <div className="driver-section-heading">
            <div>
              <h2>GPS Sharing Control</h2>
              <p>Enter the Bus ID assigned to you.</p>
            </div>

            <MapPin size={23} />
          </div>

          <label htmlFor="driverBusId">Assigned Bus ID</label>

          <input
            id="driverBusId"
            type="text"
            placeholder="Enter MongoDB Bus ID"
            value={busId}
            onChange={(event) => setBusId(event.target.value)}
            disabled={sharing || starting}
            maxLength={24}
            autoComplete="off"
          />

          <div className="driver-input-help">
            Enter the 24-character Bus ID assigned by your administrator.
          </div>

          <div className="driver-button-row">
            <button
              className="driver-start-button"
              onClick={handleGPSStart}
              disabled={sharing || starting || !online}
            >
              {starting ? (
                <RefreshCw size={18} className="driver-spin" />
              ) : (
                <Play size={18} />
              )}
              {starting ? "Connecting..." : "Start GPS Sharing"}
            </button>

            <button
              className="driver-stop-button"
              onClick={handleGPSStop}
              disabled={!sharing && !starting}
            >
              <Square size={17} />
              Stop Sharing
            </button>

            {error && (
              <button
                className="driver-retry-button"
                onClick={handleRetry}
                disabled={!online}
              >
                <RefreshCw size={17} />
                Retry
              </button>
            )}
          </div>

          <div className={`driver-message ${error ? "error" : ""}`}>
            {error ? (
              <AlertCircle size={17} />
            ) : sharing ? (
              <CheckCircle2 size={17} />
            ) : (
              <Radio size={17} />
            )}

            <span>{error || status}</span>
          </div>
        </section>

        {/* GPS statistics */}
        <section className="driver-stats">
          <div className="driver-stat-card">
            <div className="driver-stat-icon blue">
              <MapPin />
            </div>
            <span>Latitude</span>
            <strong>
              {location ? location.latitude.toFixed(6) : "--"}
            </strong>
          </div>

          <div className="driver-stat-card">
            <div className="driver-stat-icon green">
              <Navigation />
            </div>
            <span>Longitude</span>
            <strong>
              {location ? location.longitude.toFixed(6) : "--"}
            </strong>
          </div>

          <div className="driver-stat-card">
            <div className="driver-stat-icon purple">
              <Gauge />
            </div>
            <span>Speed</span>
            <strong>{speed} km/h</strong>
          </div>

          <div className="driver-stat-card">
            <div className="driver-stat-icon orange">
              <ShieldCheck />
            </div>
            <span>GPS Accuracy</span>
            <strong>
              {accuracy !== null ? `${accuracy} m` : "--"}
            </strong>
          </div>
        </section>

        {/* Current location tools */}
        <section className="driver-location-card">
          <div className="driver-section-heading">
            <div>
              <h2>Current GPS Location</h2>
              <p>Latest coordinates received from your device.</p>
            </div>
            <MapPin size={22} />
          </div>

          <div className="driver-location-row">
            <span>Latitude</span>
            <strong>
              {location ? location.latitude.toFixed(6) : "--"}
            </strong>
          </div>

          <div className="driver-location-row">
            <span>Longitude</span>
            <strong>
              {location ? location.longitude.toFixed(6) : "--"}
            </strong>
          </div>

          <div className="driver-location-row">
            <span>Direction / Heading</span>
            <strong>
              {heading == null ? "--" : `${Math.round(heading)}°`}
            </strong>
          </div>

          <div className="driver-location-actions">
            <button
              onClick={handleCopyCoordinates}
              disabled={!location}
              className="driver-secondary-button"
            >
              <Copy size={16} />
              {copied ? "Copied!" : "Copy Coordinates"}
            </button>

            <button
              onClick={handleOpenMaps}
              disabled={!location}
              className="driver-secondary-button"
            >
              <ExternalLink size={16} />
              Open in Google Maps
            </button>
          </div>
        </section>

        {/* Session information */}
        <section className="driver-location-card">
          <div className="driver-section-heading">
            <div>
              <h2>Sharing Session Information</h2>
              <p>Information about your current GPS session.</p>
            </div>
            <Clock size={22} />
          </div>

          <div className="driver-location-row">
            <span>Sharing status</span>
            <strong className={sharing ? "text-success" : "text-muted"}>
              {sharing ? "Active" : "Inactive"}
            </strong>
          </div>

          <div className="driver-location-row">
            <span>Session duration</span>
            <strong>{formatDuration(elapsedSeconds)}</strong>
          </div>

          <div className="driver-location-row">
            <span>Last successful update</span>
            <strong>
              {lastUpdated
                ? lastUpdated.toLocaleTimeString()
                : "No update yet"}
            </strong>
          </div>

          <div className="driver-location-row">
            <span>Assigned Bus ID</span>
            <strong className="driver-id">
              {busId || "Not entered"}
            </strong>
          </div>

          <div className="driver-location-row">
            <span>Update interval</span>
            <strong>Every 5 seconds</strong>
          </div>
        </section>

        {/* Important note */}
        <div className="driver-important-note">
          <ShieldCheck size={20} />

          <p>
            Keep this page open while sharing your location. Your browser
            must have location permission enabled. GPS sharing stops when
            you press Stop or close this page. For security, use GPS
            sharing only while operating your assigned bus.
          </p>
        </div>
      </main>
    </div>
  );
}

export default DriverTracking;
