
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  BusFront,
  LayoutDashboard,
  MapPin,
  Navigation,
  Clock,
  UserRound,
  Settings,
  LogOut,
  Menu,
  X,
  Search,
  ArrowRight,
  Activity,
  Route,
  CalendarDays,
  Ticket
} from "lucide-react";

import api from "../services/api";
import "./Dashboard.css";

function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");

  // Load logged-in user's profile
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await api.get("/users/profile");
        const profile = response.data.user || response.data;

        setUser(profile);

        sessionStorage.setItem(
          "busbuddy-user",
          JSON.stringify(profile)
        );
      } catch (err) {
        const savedUser = sessionStorage.getItem("busbuddy-user");

        if (savedUser) {
          try {
            setUser(JSON.parse(savedUser));
          } catch {
            sessionStorage.removeItem("busbuddy-user");
          }
        }

        setError(
          err.response?.data?.message ||
          "Unable to refresh your profile."
        );

        if (err.response?.status === 401) {
          sessionStorage.removeItem("busbuddy-token");
          sessionStorage.removeItem("busbuddy-user");
          navigate("/login");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate]);

  // Logout
  const handleLogout = () => {
    sessionStorage.removeItem("busbuddy-token");
    sessionStorage.removeItem("busbuddy-user");
    navigate("/login");
  };

  // Search buses
  const handleSearch = (e) => {
    e.preventDefault();

    if (!source.trim() || !destination.trim()) {
      alert("Please enter both starting point and destination.");
      return;
    }

    if (
      source.trim().toLowerCase() ===
      destination.trim().toLowerCase()
    ) {
      alert("Starting point and destination must be different.");
      return;
    }

    navigate(
      `/search-routes?source=${encodeURIComponent(
        source.trim()
      )}&destination=${encodeURIComponent(destination.trim())}`
    );
  };

  // Open Live Tracking
  const openLiveTracking = () => {
    navigate("/live-tracking");
  };

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">

      {/* Sidebar */}
      <aside
        className={`dashboard-sidebar ${
          menuOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="dashboard-brand">
          <div className="brand-icon">
            <BusFront size={25} />
          </div>

          <span>
            BusBuddy <strong>AI</strong>
          </span>

          <button
            className="sidebar-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <div className="sidebar-section-title">
          MENU
        </div>

        <nav className="sidebar-nav">

          <a
            href="#overview"
            className="sidebar-link active"
            onClick={() => setMenuOpen(false)}
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </a>

          <a
            href="#search-route"
            className="sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Route size={19} />
            <span>Find Routes</span>
          </a>

          <Link
            to="/live-tracking"
            className="sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Navigation size={19} />
            <span>Live Tracking</span>
          </Link>

          {/* Driver GPS - Always visible */}
          <Link
            to="/driver-tracking"
            className="sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Navigation size={19} />
            <span>Driver GPS</span>
          </Link>

          <Link
            to="/my-bookings"
            className="sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Ticket size={19} />
            <span>My Bookings</span>
          </Link>

        </nav>

        <div className="sidebar-section-title account-title">
          ACCOUNT
        </div>

        <nav className="sidebar-nav">

          <a
            href="#profile"
            className="sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <UserRound size={19} />
            <span>My Profile</span>
          </a>

          <a
            href="#settings"
            className="sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Settings size={19} />
            <span>Settings</span>
          </a>

        </nav>

        <div className="sidebar-bottom">

          <div className="sidebar-user">
            <div className="user-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div className="sidebar-user-info">
              <strong>{user?.name || "User"}</strong>
              <span>{user?.email || ""}</span>
            </div>
          </div>

          <button
            className="logout-button"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>

        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {menuOpen && (
        <div
          className="dashboard-overlay"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="dashboard-main">

        {/* Header */}
        <header className="dashboard-header">

          <div className="header-left">

            <button
              className="mobile-menu-button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={23} />
            </button>

            <div>
              <h1>Dashboard</h1>
              <p>
                Manage your journeys with BusBuddy AI.
              </p>
            </div>

          </div>

          <div className="header-profile">

            <div className="header-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div>
              <strong>{user?.name || "User"}</strong>
              <span>
                {user?.role
                  ? user.role.charAt(0).toUpperCase() +
                    user.role.slice(1)
                  : "User"}
              </span>
            </div>

          </div>

        </header>

        {error && (
          <div className="dashboard-error">
            {error}
          </div>
        )}

        {/* Welcome Section */}
        <section
          className="welcome-section"
          id="overview"
        >
          <div>
            <span className="welcome-label">
              YOUR TRAVEL ASSISTANT
            </span>

            <h2>
              Welcome back,{" "}
              {user?.name?.split(" ")[0] || "Traveller"}!
            </h2>

            <p>
              Ready for your next journey?
              Find your route and travel smarter.
            </p>
          </div>

          <div className="welcome-icon">
            <BusFront size={65} />
          </div>
        </section>

        {/* Statistics */}
        <section className="dashboard-stats">

          <div className="stat-card">
            <div className="stat-icon blue">
              <Route size={22} />
            </div>

            <div>
              <span>Total Journeys</span>
              <h3>0</h3>
              <small>Journey history coming soon</small>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon green">
              <Activity size={22} />
            </div>

            <div>
              <span>Live Buses</span>
              <h3>--</h3>
              <small>Live data not connected</small>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange">
              <Clock size={22} />
            </div>

            <div>
              <span>Saved Routes</span>
              <h3>0</h3>
              <small>Route saving coming soon</small>
            </div>
          </div>

        </section>

        {/* Route Search */}
        <section
          className="dashboard-section route-search-section"
          id="search-route"
        >
          <div className="section-heading">

            <div>
              <h2>Find Your Bus Route</h2>
              <p>
                Enter your starting point and destination.
              </p>
            </div>

            <Search size={23} />

          </div>

          <form
            className="route-search-form"
            onSubmit={handleSearch}
          >
            <div className="route-input-group">
              <MapPin size={20} />

              <input
                type="text"
                placeholder="From: Enter starting location"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                required
              />
            </div>

            <div className="route-input-group">
              <Navigation size={20} />

              <input
                type="text"
                placeholder="To: Enter destination"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="route-search-button"
            >
              Search Routes
              <ArrowRight size={18} />
            </button>
          </form>
        </section>

        {/* Live Tracking */}
        <section
          className="dashboard-section tracking-section"
          id="live-tracking"
        >
          <div className="section-heading">

            <div>
              <h2>Live Bus Tracking</h2>
              <p>
                View your bus's latest available location.
              </p>
            </div>

            <Navigation size={23} />

          </div>

          <div className="tracking-placeholder">

            <div className="tracking-icon">
              <Navigation size={35} />
            </div>

            <h3>Track Your Bus Journey</h3>

            <p>
              View the route map, current bus location,
              journey progress and upcoming stops.
            </p>

            <button
              type="button"
              className="route-search-button"
              onClick={openLiveTracking}
            >
              Open Live Tracking
              <ArrowRight size={18} />
            </button>

            <small className="tracking-demo-note">
              Live GPS data will appear when an assigned
              driver starts sharing their location.
            </small>

          </div>
        </section>

        {/* Recent Journeys */}
        <section
          className="dashboard-section journeys-section"
          id="journeys"
        >
          <div className="section-heading">

            <div>
              <h2>Recent Journeys</h2>
              <p>Your latest bus travel activity.</p>
            </div>

            <CalendarDays size={22} />

          </div>

          <div className="empty-journeys">

            <div className="empty-journeys-icon">
              <BusFront size={32} />
            </div>

            <h3>No journeys yet</h3>

            <p>
              Your completed journeys will appear here.
            </p>

            <Link to="/my-bookings">
              View My Bookings
            </Link>

          </div>
        </section>

        {/* Profile */}
        <section
          className="dashboard-section profile-section"
          id="profile"
        >
          <div className="section-heading">

            <div>
              <h2>My Profile</h2>
              <p>Your registered account details.</p>
            </div>

            <UserRound size={22} />

          </div>

          <div className="profile-details">

            <div>
              <span>Full Name</span>
              <strong>
                {user?.name || "Not available"}
              </strong>
            </div>

            <div>
              <span>Email Address</span>
              <strong>
                {user?.email || "Not available"}
              </strong>
            </div>

            <div>
              <span>Account Role</span>
              <strong>
                {user?.role || "user"}
              </strong>
            </div>

          </div>
        </section>

        {/* Settings */}
        <section
          className="dashboard-section profile-section"
          id="settings"
        >
          <div className="section-heading">

            <div>
              <h2>Settings</h2>
              <p>Manage your account preferences.</p>
            </div>

            <Settings size={22} />

          </div>

          <div className="profile-details">

            <div>
              <span>Account</span>
              <strong>Active</strong>
            </div>

            <div>
              <span>Platform</span>
              <strong>BusBuddy AI</strong>
            </div>

          </div>
        </section>

        {/* Footer */}
        <footer className="dashboard-footer">
          <p>
            © {new Date().getFullYear()} BusBuddy AI.
            Travel Smarter.
          </p>
        </footer>

      </main>
    </div>
  );
}

export default Dashboard;
