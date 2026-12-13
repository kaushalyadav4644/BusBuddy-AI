
import { useEffect, useState } from "react";

import {
  BusFront,
  MapPin,
  Navigation,
  ShieldCheck,
  BrainCircuit,
  Route,
  Search,
  ArrowRight,
  Menu,
  X,
  Activity,
  Globe,
  Moon,
  Sun
} from "lucide-react";

import { Link } from "react-router-dom";

import api from "../services/api";
import "../App.css";

function Home() {
  const [backendStatus, setBackendStatus] = useState("checking");
  const [menuOpen, setMenuOpen] = useState(false);

  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [searchMessage, setSearchMessage] = useState("");

  // Load saved theme preference
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("busbuddy-theme") === "dark";
  });

  // Check backend connection
  useEffect(() => {
    const checkBackend = async () => {
      try {
        const response = await api.get("/health");

        setBackendStatus(
          response.data.success ? "connected" : "error"
        );
      } catch {
        setBackendStatus("error");
      }
    };

    checkBackend();
  }, []);

  // Toggle Light/Dark Mode
  const toggleTheme = () => {
    setDarkMode((previous) => {
      const next = !previous;

      localStorage.setItem(
        "busbuddy-theme",
        next ? "dark" : "light"
      );

      return next;
    });
  };

  // Handle bus search
  const handleSearch = (e) => {
    e.preventDefault();

    if (!source.trim() || !destination.trim()) {
      setSearchMessage(
        "Please enter both starting and destination locations."
      );
      return;
    }

    if (
      source.trim().toLowerCase() ===
      destination.trim().toLowerCase()
    ) {
      setSearchMessage(
        "Starting point and destination cannot be the same."
      );
      return;
    }

    setSearchMessage(
      `Your journey: ${source.trim()} to ${destination.trim()}. Actual route search will be available soon.`
    );
  };

  // Close mobile menu
  const closeMenu = () => {
    setMenuOpen(false);
  };

  // Application features
  const features = [
    {
      icon: MapPin,
      title: "Live Bus Tracking",
      description:
        "See the location of participating buses through authorized GPS tracking."
    },
    {
      icon: BrainCircuit,
      title: "AI Arrival Prediction",
      description:
        "Get estimated bus arrival times using historical journey observations and machine learning."
    },
    {
      icon: Route,
      title: "Smart Route Finder",
      description:
        "Discover possible bus journeys between your starting point and destination."
    },
    {
      icon: Activity,
      title: "Crowd Information",
      description:
        "Check recent passenger crowding reports before choosing your bus."
    }
  ];

  return (
    <div className={`app ${darkMode ? "dark-mode" : "light-mode"}`}>

      {/* ================= NAVBAR ================= */}

      <header className="navbar">

        {/* BRAND */}

        <Link to="/" className="brand" onClick={closeMenu}>

          <span className="brand-icon">
            <BusFront size={25} />
          </span>

          <span>
            BusBuddy<span className="brand-ai">AI</span>
            <small>SMART PUBLIC TRANSPORT</small>
          </span>

        </Link>

        {/* MOBILE MENU BUTTON */}

        <button
          className="mobile-menu"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>

        {/* NAVIGATION LINKS */}

        <nav className={menuOpen ? "nav-links open" : "nav-links"}>

          <a href="#home" onClick={closeMenu}>
            Home
          </a>

          <a href="#features" onClick={closeMenu}>
            Features
          </a>

          <a href="#about" onClick={closeMenu}>
            About
          </a>

          <a href="#search" onClick={closeMenu}>
            Find a Bus
          </a>

        </nav>

        {/* NAVBAR ACTIONS */}

        <div className="nav-actions">

          {/* BACKEND STATUS */}

          <span className="backend-indicator">

            <span className={`status-dot ${backendStatus}`} />

            {backendStatus === "connected"
              ? "System Online"
              : backendStatus === "checking"
              ? "Connecting..."
              : "Backend Offline"}

          </span>

          {/* DARK MODE BUTTON */}

          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={
              darkMode
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            title={darkMode ? "Light Mode" : "Dark Mode"}
          >

            {darkMode ? (
              <Sun size={19} />
            ) : (
              <Moon size={19} />
            )}

          </button>

          {/* SIGN IN */}

          <Link
            to="/login"
            className="login-button"
            onClick={closeMenu}
          >
            Sign In
          </Link>

        </div>

      </header>

      {/* ================= MAIN CONTENT ================= */}

      <main>

        {/* HERO SECTION */}

        <section className="hero" id="home">

          <div className="hero-content">

            <div className="eyebrow">
              <span className="eyebrow-dot" />
              SMART TRANSPORTATION FOR COIMBATORE
            </div>

            <h1>
              Your Journey.
              <br />
              <span>Smarter with AI.</span>
            </h1>

            <p className="hero-description">
              Find bus routes, discover nearby stops and get
              intelligent arrival estimates. Make every journey
              easier with BusBuddy AI.
            </p>

            <div className="hero-actions">

              <a href="#search" className="primary-button">
                Find Your Bus
                <ArrowRight size={18} />
              </a>

              <a href="#features" className="secondary-button">
                Explore Features
              </a>

            </div>

            <div className="hero-trust">
              <ShieldCheck size={19} />

              <span>
                Built for smarter and more accessible public transportation.
              </span>
            </div>

          </div>

          {/* HERO VISUAL */}

          <div className="hero-visual">

            <div className="visual-glow" />

            <div className="map-card">

              <div className="map-top">

                <div>
                  <span className="map-label">YOUR CITY</span>
                  <h3>Coimbatore</h3>
                </div>

                <span className="map-icon">
                  <Navigation size={19} />
                </span>

              </div>

              <div className="route-illustration">

                <div className="route-line" />

                <div className="route-point start-point">
                  <MapPin size={21} />
                </div>

                <div className="route-point middle-point">
                  <BusFront size={22} />
                </div>

                <div className="route-point end-point">
                  <MapPin size={21} />
                </div>

                <div className="route-caption caption-start">
                  Starting point
                </div>

                <div className="route-caption caption-middle">
                  Bus journey
                </div>

                <div className="route-caption caption-end">
                  Destination
                </div>

              </div>

              <div className="map-bottom">

                <div>
                  <span className="map-label">PLATFORM</span>
                  <strong>BusBuddy AI</strong>
                </div>

                <span className="map-live">
                  <span /> Pilot-ready
                </span>

              </div>

            </div>

            {/* FLOATING AI CARD */}

            <div className="floating-card">

              <div className="floating-icon">
                <BrainCircuit size={21} />
              </div>

              <div>
                <strong>AI Powered</strong>
                <span>Arrival prediction</span>
              </div>

            </div>

          </div>

        </section>

        {/* ================= SEARCH SECTION ================= */}

        <section className="search-section" id="search">

          <div className="section-heading">

            <span className="section-label">
              START YOUR JOURNEY
            </span>

            <h2>Where do you want to go?</h2>

            <p>
              Enter your starting point and destination.
            </p>

          </div>

          <form className="search-box" onSubmit={handleSearch}>

            {/* SOURCE */}

            <div className="location-input">

              <span className="input-icon origin-icon">
                <MapPin size={21} />
              </span>

              <div>
                <label htmlFor="source">FROM</label>

                <input
                  id="source"
                  type="text"
                  placeholder="Enter starting location"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  autoComplete="off"
                />
              </div>

            </div>

            <div className="input-divider" />

            {/* DESTINATION */}

            <div className="location-input">

              <span className="input-icon destination-icon">
                <Navigation size={21} />
              </span>

              <div>
                <label htmlFor="destination">TO</label>

                <input
                  id="destination"
                  type="text"
                  placeholder="Enter destination"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  autoComplete="off"
                />
              </div>

            </div>

            {/* SEARCH BUTTON */}

            <button type="submit" className="search-button">
              <Search size={19} />
              Find Routes
            </button>

          </form>

          {searchMessage && (
            <p className="search-message" role="status">
              {searchMessage}
            </p>
          )}

          <p className="search-note">
            <MapPin size={15} />
            Starting with Coimbatore city routes
          </p>

        </section>

        {/* ================= FEATURES ================= */}

        <section className="features-section" id="features">

          <div className="section-heading">

            <span className="section-label">
              OUR TECHNOLOGY
            </span>

            <h2>Smarter travel starts here.</h2>

            <p>
              Technology designed to make public transport easier.
            </p>

          </div>

          <div className="features-grid">

            {features.map((feature, index) => {

              const Icon = feature.icon;

              return (
                <article
                  className="feature-card"
                  key={feature.title}
                >

                  <div className="feature-icon">
                    <Icon size={26} />
                  </div>

                  <h3>{feature.title}</h3>

                  <p>{feature.description}</p>

                  <span className="feature-number">
                    0{index + 1}
                  </span>

                </article>
              );

            })}

          </div>

        </section>

        {/* ================= ABOUT ================= */}

        <section className="about-section" id="about">

          <div className="about-icon">
            <Globe size={34} />
          </div>

          <div>

            <span className="section-label">
              OUR MISSION
            </span>

            <h2>
              Making public transportation smarter.
            </h2>

            <p>
              BusBuddy AI aims to bring intelligent route planning,
              verified bus tracking and machine learning-based
              arrival estimates into one accessible platform.
            </p>

          </div>

        </section>

      </main>

      {/* ================= FOOTER ================= */}

      <footer className="footer">

        <Link to="/" className="brand footer-brand">

          <span className="brand-icon">
            <BusFront size={22} />
          </span>

          <span>
            BusBuddy<span className="brand-ai">AI</span>
            <small>SMART PUBLIC TRANSPORT</small>
          </span>

        </Link>

        <p>
          © 2026 BusBuddy AI. Built for smarter journeys.
        </p>

      </footer>

    </div>
  );
}

export default Home;
