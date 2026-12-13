
import { useCallback, useEffect, useState } from "react";
import {
  useSearchParams,
  Link,
  useNavigate
} from "react-router-dom";

import {
  BusFront,
  MapPin,
  Navigation,
  Clock,
  IndianRupee,
  Route,
  Search,
  Wifi,
  Armchair,
  AlertCircle,
  ArrowRight,
  LayoutDashboard,
  UserRound,
  Settings,
  Ticket,
  LogOut,
  Menu,
  X,
  CalendarDays,
  RefreshCw,
  Sparkles,
  Trophy,
  Wallet,
  Zap,
  CheckCircle2
} from "lucide-react";

import api from "../services/api";
import "./SearchRoutes.css";

// ========================================
// DATE HELPERS
// ========================================

const getLocalDate = () => {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getDayName = (dateString) => {
  const [year, month, day] = dateString.split("-").map(Number);

  const date = new Date(year, month - 1, day);

  return date.toLocaleDateString("en-US", {
    weekday: "long"
  });
};

const formatDate = (dateString) => {
  if (!dateString) return "";

  const [year, month, day] = dateString.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "long",
      year: "numeric"
    }
  );
};

// ========================================
// FORMAT DURATION
// ========================================

function formatDuration(minutes) {
  const value = Number(minutes);

  if (!Number.isFinite(value) || value < 0) {
    return "Duration unavailable";
  }

  const hours = Math.floor(value / 60);
  const remainingMinutes = value % 60;

  if (hours === 0) {
    return `${remainingMinutes} minutes`;
  }

  if (remainingMinutes === 0) {
    return `${hours} hours`;
  }

  return `${hours}h ${remainingMinutes}m`;
}

// ========================================
// RECOMMENDATION OPTIONS
// ========================================

const recommendationOptions = [
  {
    value: "best",
    label: "Best Overall",
    description: "Balance of fare and duration",
    icon: Trophy
  },
  {
    value: "cheapest",
    label: "Cheapest",
    description: "Prioritize lower ticket prices",
    icon: Wallet
  },
  {
    value: "fastest",
    label: "Fastest",
    description: "Prioritize shorter journeys",
    icon: Zap
  }
];

// ========================================
// SEARCH ROUTES COMPONENT
// ========================================

function SearchRoutes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [source, setSource] = useState(
    searchParams.get("source") || ""
  );

  const [destination, setDestination] = useState(
    searchParams.get("destination") || ""
  );

  const [journeyDate, setJourneyDate] = useState(
    searchParams.get("journeyDate") || getLocalDate()
  );

  const initialPreference = searchParams.get("preference");

  const [preference, setPreference] = useState(
    ["best", "cheapest", "fastest"].includes(initialPreference)
      ? initialPreference
      : "best"
  );

  const [routes, setRoutes] = useState([]);

  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const [error, setError] = useState("");

  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState(null);

  // ========================================
  // LOAD USER DETAILS
  // ========================================

  useEffect(() => {
    const loadUser = async () => {
      try {
        const response = await api.get("/users/profile");

        setUser(response.data.user);

      } catch (err) {
        const savedUser = sessionStorage.getItem("busbuddy-user");

        if (savedUser) {
          try {
            setUser(JSON.parse(savedUser));
          } catch {
            setUser(null);
          }
        }

        if (err.response?.status === 401) {
          sessionStorage.removeItem("busbuddy-token");
          sessionStorage.removeItem("busbuddy-user");

          navigate("/login");
        }
      }
    };

    loadUser();
  }, [navigate]);

  // ========================================
  // LOGOUT
  // ========================================

  const handleLogout = () => {
    sessionStorage.removeItem("busbuddy-token");
    sessionStorage.removeItem("busbuddy-user");

    navigate("/login");
  };

  // ========================================
  // SMART ROUTE RECOMMENDATIONS
  // ========================================

  const fetchRoutes = useCallback(async (
    from,
    to,
    selectedDate,
    selectedPreference = "best"
  ) => {
    if (!from.trim() || !to.trim()) {
      setError(
        "Please enter both starting point and destination."
      );
      return;
    }

    if (
      from.trim().toLowerCase() ===
      to.trim().toLowerCase()
    ) {
      setError(
        "Starting point and destination must be different."
      );
      return;
    }

    if (!selectedDate || selectedDate < getLocalDate()) {
      setError("Please select a valid journey date.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSearched(true);
      setRoutes([]);

      setSource(from.trim());
      setDestination(to.trim());
      setJourneyDate(selectedDate);
      setPreference(selectedPreference);

      setSearchParams({
        source: from.trim(),
        destination: to.trim(),
        journeyDate: selectedDate,
        preference: selectedPreference
      });

      // Request smart recommendations from backend
      const response = await api.get("/routes/recommend", {
        params: {
          source: from.trim(),
          destination: to.trim(),
          preference: selectedPreference
        }
      });

      const recommendations =
        response.data.recommendations || [];

      // Filter routes according to selected journey day
      const selectedDay = getDayName(selectedDate);

      const dateAvailableRoutes = recommendations.filter((item) => {
        const operatingDays = item.operatingDays || [];

        // If no operating days are specified,
        // treat the route as available every day.
        if (operatingDays.length === 0) {
          return true;
        }

        return operatingDays.includes(selectedDay);
      });

      setRoutes(dateAvailableRoutes);

    } catch (err) {
      setRoutes([]);

      setError(
        err.response?.data?.message ||
        "Unable to generate route recommendations. Please try again."
      );

    } finally {
      setLoading(false);
    }
  }, [setSearchParams]);

  // ========================================
  // INITIAL SEARCH FROM URL
  // ========================================

  useEffect(() => {
    const initialSource = searchParams.get("source");
    const initialDestination = searchParams.get("destination");
    const initialDate = searchParams.get("journeyDate");
    const initialPreference = searchParams.get("preference");

    if (initialSource && initialDestination) {
      fetchRoutes(
        initialSource,
        initialDestination,
        initialDate || getLocalDate(),
        ["best", "cheapest", "fastest"].includes(initialPreference)
          ? initialPreference
          : "best"
      );
    }
  }, [fetchRoutes, searchParams]);

  // ========================================
  // FORM SUBMISSION
  // ========================================

  const handleSubmit = (e) => {
    e.preventDefault();

    fetchRoutes(
      source,
      destination,
      journeyDate,
      preference
    );
  };

  // ========================================
  // CHANGE RECOMMENDATION TYPE
  // ========================================

  const handlePreferenceChange = (newPreference) => {
    setPreference(newPreference);

    if (searched && source && destination) {
      fetchRoutes(
        source,
        destination,
        journeyDate,
        newPreference
      );
    }
  };

  // ========================================
  // SELECT SEATS
  // ========================================

  const handleSelectSeats = (route) => {
    if (!route?._id) {
      setError(
        "Route ID is missing. Please refresh and try again."
      );
      return;
    }

    navigate(
      `/select-seats/${route._id}?journeyDate=${journeyDate}`
    );
  };

  // ========================================
  // MAIN PAGE
  // ========================================

  return (
    <div className="search-routes-layout">

      {/* SIDEBAR */}

      <aside
        className={`search-sidebar ${
          menuOpen ? "search-sidebar-open" : ""
        }`}
      >

        <div className="search-sidebar-brand">

          <div className="search-sidebar-brand-icon">
            <BusFront size={25} />
          </div>

          <span>
            BusBuddy <strong>AI</strong>
          </span>

          <button
            className="search-sidebar-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>

        </div>

        <div className="search-sidebar-title">
          MENU
        </div>

        <nav className="search-sidebar-nav">

          <Link
            to="/dashboard"
            className="search-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </Link>

          <Link
            to="/search-routes"
            className="search-sidebar-link active"
            onClick={() => setMenuOpen(false)}
          >
            <Route size={19} />
            <span>Find Routes</span>
          </Link>

          <Link
            to="/live-tracking"
            className="search-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Navigation size={19} />
            <span>Live Tracking</span>
          </Link>

          <Link
            to="/my-bookings"
            className="search-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Ticket size={19} />
            <span>My Bookings</span>
          </Link>

        </nav>

        <div className="search-sidebar-title search-account-title">
          ACCOUNT
        </div>

        <nav className="search-sidebar-nav">

          <Link
            to="/dashboard#profile"
            className="search-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <UserRound size={19} />
            <span>My Profile</span>
          </Link>

          <Link
            to="/dashboard#settings"
            className="search-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Settings size={19} />
            <span>Settings</span>
          </Link>

        </nav>

        {/* SIDEBAR USER */}

        <div className="search-sidebar-bottom">

          <div className="search-sidebar-user">

            <div className="search-user-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div className="search-user-info">
              <strong>{user?.name || "User"}</strong>
              <span>{user?.email || ""}</span>
            </div>

          </div>

          <button
            className="search-logout-button"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="search-routes-main">

        {/* HEADER */}

        <header className="search-main-header">

          <div className="search-header-left">

            <button
              className="search-mobile-menu"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={23} />
            </button>

            <div>
              <h1>Find Routes</h1>
              <p>
                Search buses and discover smarter journeys.
              </p>
            </div>

          </div>

          <div className="search-header-profile">

            <div className="search-header-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div>
              <strong>{user?.name || "User"}</strong>
              <span>Passenger</span>
            </div>

          </div>

        </header>

        {/* PAGE CONTENT */}

        <div className="search-page-content">

          {/* INTRODUCTION */}

          <section className="search-intro">

            <span className="search-eyebrow">
              SMART BUS SEARCH
            </span>

            <h2>Find Your Perfect Bus Route</h2>

            <p>
              Compare fares, journey durations and discover
              the best bus for your trip.
            </p>

          </section>

          {/* SEARCH FORM */}

          <section className="search-form-card">

            <form
              onSubmit={handleSubmit}
              className="search-routes-form"
            >

              <label className="search-field">

                <span>Starting Point</span>

                <div>
                  <MapPin size={20} />

                  <input
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder="Example: Coimbatore"
                    required
                  />
                </div>

              </label>

              <label className="search-field">

                <span>Destination</span>

                <div>
                  <Navigation size={20} />

                  <input
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Example: Chennai"
                    required
                  />
                </div>

              </label>

              <label className="search-field">

                <span>Journey Date</span>

                <div>
                  <CalendarDays size={20} />

                  <input
                    type="date"
                    value={journeyDate}
                    min={getLocalDate()}
                    onChange={(e) => setJourneyDate(e.target.value)}
                    required
                  />
                </div>

              </label>

              <button
                type="submit"
                disabled={loading}
              >
                {loading ? (
                  <RefreshCw
                    size={18}
                    className="search-button-spin"
                  />
                ) : (
                  <Search size={19} />
                )}

                {loading ? "Searching..." : "Find Routes"}
              </button>

            </form>

          </section>

          {/* SMART RECOMMENDATION OPTIONS */}

          <section className="recommendation-section">

            <div className="recommendation-heading">
              <div>
                <span className="recommendation-eyebrow">
                  <Sparkles size={15} />
                  SMART RECOMMENDATIONS
                </span>

                <h3>How would you like to travel?</h3>

                <p>
                  Choose what matters most for your journey.
                </p>
              </div>
            </div>

            <div className="recommendation-options">

              {recommendationOptions.map((option) => {
                const OptionIcon = option.icon;

                return (
                  <button
                    type="button"
                    key={option.value}
                    className={`recommendation-option ${
                      preference === option.value
                        ? "recommendation-option-active"
                        : ""
                    }`}
                    onClick={() =>
                      handlePreferenceChange(option.value)
                    }
                    disabled={loading}
                  >

                    <span className="recommendation-option-icon">
                      <OptionIcon size={21} />
                    </span>

                    <span className="recommendation-option-content">
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </span>

                    {preference === option.value && (
                      <CheckCircle2
                        className="recommendation-option-check"
                        size={19}
                      />
                    )}

                  </button>
                );
              })}

            </div>

          </section>

          {/* ERROR */}

          {error && (
            <div className="search-error">
              <AlertCircle size={19} />
              {error}
            </div>
          )}

          {/* LOADING */}

          {loading && (
            <div className="search-loading">
              <div className="search-spinner"></div>

              <p>
                Finding the best routes for your journey...
              </p>
            </div>
          )}

          {/* SEARCH RESULTS */}

          {!loading && searched && !error && (

            <section className="search-results">

              <div className="search-results-heading">

                <div>
                  <h2>Recommended Buses</h2>

                  <p>
                    {source}
                    <ArrowRight size={13} />
                    {destination}
                  </p>

                  <small className="search-selected-date">
                    <CalendarDays size={14} />
                    {formatDate(journeyDate)}
                    {" · "}
                    {getDayName(journeyDate)}
                  </small>

                </div>

                <span>
                  {routes.length} result(s)
                </span>

              </div>

              {/* NO ROUTES */}

              {routes.length === 0 ? (

                <div className="no-routes-card">

                  <BusFront size={42} />

                  <h3>No recommended buses found</h3>

                  <p>
                    No active route matching your selected
                    journey and travel preference was found.
                    Try another date or recommendation type.
                  </p>

                </div>

              ) : (

                <div className="route-results-list">

                  {routes.map((item, index) => (

                    <article
                      className={`route-result-card ${
                        index === 0
                          ? "route-result-card-best"
                          : ""
                      }`}
                      key={item._id}
                    >

                      {/* RECOMMENDATION BADGE */}

                      {index === 0 && (
                        <div className="route-recommendation-badge">
                          <Sparkles size={15} />
                          {preference === "cheapest"
                            ? "Top Budget Choice"
                            : preference === "fastest"
                              ? "Fastest Recommended"
                              : "Best Overall Choice"}
                        </div>
                      )}

                      {/* BUS INFORMATION */}

                      <div className="route-card-top">

                        <div className="route-bus-icon">
                          <BusFront size={25} />
                        </div>

                        <div className="route-bus-info">

                          <h3>
                            {item.bus?.busNumber ||
                              "Bus details unavailable"}
                          </h3>

                          <p>
                            {item.bus?.operator || "Unknown operator"}
                          </p>

                        </div>

                        <span className="route-bus-type">
                          {item.bus?.busType || "Bus"}
                        </span>

                      </div>

                      {/* JOURNEY TIMING */}

                      <div className="route-timing">

                        <div>
                          <strong>
                            {item.departureTime || "--:--"}
                          </strong>

                          <span>{item.source}</span>
                        </div>

                        <div className="route-duration">

                          <span>
                            {formatDuration(item.duration)}
                          </span>

                          <div className="route-duration-line">
                            <span></span>
                          </div>

                          <small>
                            {item.distance ?? "--"} km
                          </small>

                        </div>

                        <div>
                          <strong>
                            {item.arrivalTime || "--:--"}
                          </strong>

                          <span>{item.destination}</span>
                        </div>

                      </div>

                      {/* ROUTE DETAILS */}

                      <div className="route-card-details">

                        <div>
                          <IndianRupee size={16} />
                          <span>₹{item.fare ?? "--"}</span>
                        </div>

                        <div>
                          <Armchair size={16} />

                          <span>
                            {item.bus?.capacity ?? "—"} seats capacity
                          </span>
                        </div>

                        <div>
                          <Clock size={16} />

                          <span>
                            {formatDuration(item.duration)}
                          </span>
                        </div>

                      </div>

                      {/* RECOMMENDATION REASON */}

                      {item.recommendationReason && (
                        <div className="route-recommendation-reason">
                          <Sparkles size={15} />

                          <span>
                            {item.recommendationReason}
                          </span>
                        </div>
                      )}

                      {/* RECOMMENDATION SCORE */}

                      {Number.isFinite(
                        Number(item.recommendationScore)
                      ) && (
                        <div className="route-score">
                          <span>Recommendation score</span>

                          <strong>
                            {Number(item.recommendationScore).toFixed(0)}/100
                          </strong>
                        </div>
                      )}

                      {/* STOPS */}

                      {item.stops?.length > 0 && (

                        <div className="route-stops">

                          <strong>
                            <Route size={15} />
                            Stops:
                          </strong>

                          <span>
                            {item.stops.join(" → ")}
                          </span>

                        </div>

                      )}

                      {/* AMENITIES */}

                      {item.bus?.amenities?.length > 0 && (

                        <div className="route-amenities">
                          <Wifi size={15} />

                          {item.bus.amenities.join(" · ")}
                        </div>

                      )}

                      {/* OPERATING DAYS */}

                      <div className="route-operating-days">
                        Operating days:{" "}

                        {item.operatingDays?.length
                          ? item.operatingDays.join(", ")
                          : "Not specified"}
                      </div>

                      {/* SELECT SEATS */}

                      <div className="route-booking-action">

                        <button
                          type="button"
                          className="select-seats-button"
                          onClick={() => handleSelectSeats(item)}
                        >
                          <Armchair size={18} />
                          Select Seats
                          <ArrowRight size={18} />
                        </button>

                      </div>

                    </article>

                  ))}

                </div>

              )}

            </section>

          )}

          {/* EMPTY STATE */}

          {!searched && !loading && (

            <div className="search-empty-state">

              <div>
                <BusFront size={38} />
              </div>

              <h3>Your next journey starts here</h3>

              <p>
                Enter your starting point, destination and
                travel date. Then choose how you want to travel.
              </p>

            </div>

          )}

          {/* FOOTER */}

          <footer className="search-page-footer">
            © {new Date().getFullYear()} BusBuddy AI. Travel Smarter.
          </footer>

        </div>

      </main>

    </div>
  );
}

export default SearchRoutes;
