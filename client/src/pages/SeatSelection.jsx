
import { useCallback, useEffect, useState } from "react";

import {
  useNavigate,
  useParams,
  useSearchParams,
  Link,
} from "react-router-dom";

import {
  BusFront,
  Armchair,
  ArrowLeft,
  CheckCircle,
  IndianRupee,
  RefreshCw,
  AlertCircle,
  LayoutDashboard,
  Route,
  Navigation,
  Ticket,
  UserRound,
  Settings,
  LogOut,
  Menu,
  X,
  CalendarDays,
} from "lucide-react";

import api from "../services/api";
import "./SeatSelection.css";

// ==========================================
// GET TODAY'S DATE IN LOCAL YYYY-MM-DD FORMAT
// ==========================================

const getLocalDate = () => {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

// ==========================================
// VALIDATE DATE WITHOUT TIMEZONE ISSUES
// ==========================================

const isValidDate = (date) => {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return false;
  }

  const [year, month, day] = date.split("-").map(Number);

  const parsed = new Date(
    Date.UTC(year, month - 1, day)
  );

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
};

// ==========================================
// MAIN COMPONENT
// ==========================================

function SeatSelection() {
  const { routeId } = useParams();

  const navigate = useNavigate();

  const [searchParams, setSearchParams] = useSearchParams();

  // Read selected journey date from URL
  const [journeyDate, setJourneyDate] = useState(() => {
    const urlDate = searchParams.get("journeyDate");

    if (
      urlDate &&
      isValidDate(urlDate) &&
      urlDate >= getLocalDate()
    ) {
      return urlDate;
    }

    return getLocalDate();
  });

  const [route, setRoute] = useState(null);

  const [seats, setSeats] = useState([]);

  const [selectedSeats, setSelectedSeats] = useState([]);

  const [loading, setLoading] = useState(true);

  const [bookingLoading, setBookingLoading] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const [menuOpen, setMenuOpen] = useState(false);

  const [user, setUser] = useState(null);

  // ==========================================
  // LOAD USER PROFILE
  // ==========================================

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

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    sessionStorage.removeItem("busbuddy-token");

    sessionStorage.removeItem("busbuddy-user");

    navigate("/login");
  };

  // ==========================================
  // FETCH DATE-SPECIFIC SEAT AVAILABILITY
  // ==========================================

  const fetchSeats = useCallback(async () => {
    if (
      !routeId ||
      !journeyDate ||
      !isValidDate(journeyDate)
    ) {
      setError("Please select a valid journey date.");

      setLoading(false);

      return;
    }

    if (journeyDate < getLocalDate()) {
      setError("You cannot select a past journey date.");

      setLoading(false);

      return;
    }

    try {
      setLoading(true);

      setError("");

      setSuccess("");

      setSelectedSeats([]);

      const response = await api.get(
        `/bookings/availability/${routeId}`,
        {
          params: {
            journeyDate,
          },
        }
      );

      setRoute(response.data.route);

      setSeats(response.data.seats || []);

    } catch (err) {
      setRoute(null);

      setSeats([]);

      setError(
        err.response?.data?.message ||
          "Unable to load seat availability."
      );

    } finally {
      setLoading(false);
    }
  }, [routeId, journeyDate]);

  // Load seats whenever route or date changes
  useEffect(() => {
    fetchSeats();
  }, [fetchSeats]);

  // ==========================================
  // CHANGE JOURNEY DATE
  // ==========================================

  const handleDateChange = (e) => {
    const newDate = e.target.value;

    if (!newDate || !isValidDate(newDate)) {
      setError("Please select a valid journey date.");

      return;
    }

    if (newDate < getLocalDate()) {
      setError("You cannot select a past journey date.");

      return;
    }

    setJourneyDate(newDate);

    setSearchParams(
      {
        journeyDate: newDate,
      },
      {
        replace: true,
      }
    );

    setSelectedSeats([]);

    setError("");

    setSuccess("");
  };

  // ==========================================
  // SELECT OR UNSELECT SEAT
  // ==========================================

  const toggleSeat = (seat) => {
    if (
      seat.status !== "available" ||
      bookingLoading
    ) {
      return;
    }

    setSelectedSeats((previous) => {
      if (previous.includes(seat.seatNumber)) {
        return previous.filter(
          (number) => number !== seat.seatNumber
        );
      }

      if (previous.length >= 6) {
        setError("You can select a maximum of 6 seats.");

        return previous;
      }

      setError("");

      return [...previous, seat.seatNumber];
    });
  };

  // ==========================================
  // CALCULATE TOTAL FARE
  // ==========================================

  const totalFare =
    Number(route?.fare || 0) * selectedSeats.length;

  // ==========================================
  // CONFIRM BOOKING
  // ==========================================

  const handleBooking = async () => {
    if (!journeyDate || !isValidDate(journeyDate)) {
      setError("Please select a valid journey date.");

      return;
    }

    if (journeyDate < getLocalDate()) {
      setError("You cannot book a journey in the past.");

      return;
    }

    if (selectedSeats.length === 0) {
      setError("Please select at least one seat.");

      return;
    }

    try {
      setBookingLoading(true);

      setError("");

      setSuccess("");

      const response = await api.post("/bookings", {
        routeId,
        journeyDate,
        seats: selectedSeats.length,
        seatNumbers: selectedSeats,
      });

      setSuccess(
        response.data.message || "Booking successful!"
      );

      setTimeout(() => {
        navigate("/my-bookings");
      }, 1200);

    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Booking failed. Please try again."
      );

      if (err.response?.status === 409) {
        await fetchSeats();
      }

    } finally {
      setBookingLoading(false);
    }
  };

  // ==========================================
  // LOADING SCREEN
  // ==========================================

  if (loading) {
    return (
      <div className="seat-loading">
        <div className="seat-spinner"></div>

        <p>Loading available seats...</p>
      </div>
    );
  }

  // ==========================================
  // ROUTE ERROR SCREEN
  // ==========================================

  if (error && !route) {
    return (
      <div className="seat-loading">
        <AlertCircle size={35} />

        <h2>Unable to load seats</h2>

        <p>{error}</p>

        <button onClick={() => navigate("/dashboard")}>
          Back to Dashboard
        </button>

        <button onClick={fetchSeats}>
          Try Again
        </button>
      </div>
    );
  }

  // ==========================================
  // MAIN PAGE
  // ==========================================

  return (
    <div className="seat-page-layout">

      {/* SIDEBAR */}

      <aside
        className={`seat-sidebar ${
          menuOpen ? "seat-sidebar-open" : ""
        }`}
      >
        <div className="seat-sidebar-brand">

          <div className="seat-sidebar-brand-icon">
            <BusFront size={25} />
          </div>

          <span>
            BusBuddy <strong>AI</strong>
          </span>

          <button
            className="seat-sidebar-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>

        </div>

        <div className="seat-sidebar-title">
          MENU
        </div>

        <nav className="seat-sidebar-nav">

          <Link
            to="/dashboard"
            className="seat-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </Link>

          <Link
            to="/search-routes"
            className="seat-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Route size={19} />
            <span>Find Routes</span>
          </Link>

          <Link
            to="/live-tracking"
            className="seat-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Navigation size={19} />
            <span>Live Tracking</span>
          </Link>

          <Link
            to="/my-bookings"
            className="seat-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Ticket size={19} />
            <span>My Bookings</span>
          </Link>

        </nav>

        <div className="seat-sidebar-title seat-account-title">
          ACCOUNT
        </div>

        <nav className="seat-sidebar-nav">

          <Link
            to="/dashboard#profile"
            className="seat-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <UserRound size={19} />
            <span>My Profile</span>
          </Link>

          <Link
            to="/dashboard#settings"
            className="seat-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Settings size={19} />
            <span>Settings</span>
          </Link>

        </nav>

        <div className="seat-sidebar-bottom">

          <div className="seat-sidebar-user">

            <div className="seat-user-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div className="seat-user-info">
              <strong>{user?.name || "User"}</strong>

              <span>{user?.email || ""}</span>
            </div>

          </div>

          <button
            className="seat-logout-button"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>

        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="seat-main">

        {/* HEADER */}

        <header className="seat-main-header">

          <div className="seat-header-left">

            <button
              className="seat-mobile-menu"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={23} />
            </button>

            <div>
              <h1>Select Seats</h1>

              <p>
                Choose your journey date and preferred seats.
              </p>
            </div>

          </div>

          <div className="seat-header-profile">

            <div className="seat-header-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div>
              <strong>{user?.name || "User"}</strong>

              <span>Passenger</span>
            </div>

          </div>

        </header>

        <div className="seat-container">

          {/* BACK BUTTON */}

          <button
            className="seat-back-button"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={18} />
            Back to Routes
          </button>

          {/* ROUTE DETAILS */}

          <section className="seat-route-card">

            <div>

              <span className="seat-section-label">
                YOUR JOURNEY
              </span>

              <h2>
                {route?.source}

                <span>→</span>

                {route?.destination}
              </h2>

              <p>
                {route?.busNumber || "Bus"} ·{" "}
                {route?.busType || "Bus"}
              </p>

            </div>

            <div className="seat-fare">

              <span>Price per seat</span>

              <strong>
                ₹{Number(route?.fare || 0).toLocaleString("en-IN")}
              </strong>

            </div>

          </section>

          {/* JOURNEY DATE PICKER */}

          <section className="seat-date-card">

            <div className="seat-date-heading">

              <CalendarDays size={22} />

              <div>
                <h2>Select Journey Date</h2>

                <p>
                  Available seats depend on your travel date.
                </p>
              </div>

            </div>

            <div className="seat-date-input-wrapper">

              <label htmlFor="journeyDate">
                Travel Date
              </label>

              <input
                id="journeyDate"
                type="date"
                min={getLocalDate()}
                value={journeyDate}
                onChange={handleDateChange}
                disabled={bookingLoading}
                required
              />

            </div>

          </section>

          {/* ERROR MESSAGE */}

          {error && (
            <div className="seat-message seat-error">

              <AlertCircle size={18} />

              {error}

            </div>
          )}

          {/* SUCCESS MESSAGE */}

          {success && (
            <div className="seat-message seat-success">

              <CheckCircle size={18} />

              {success}

            </div>
          )}

          {/* SEAT SELECTION */}

          <section className="seat-selection-layout">

            {/* BUS SEAT MAP */}

            <div className="seat-map-card">

              <div className="seat-map-heading">

                <div>
                  <h2>Select Your Seats</h2>

                  <p>
                    Seats available for {journeyDate}.
                  </p>
                </div>

                <button
                  className="seat-refresh-button"
                  onClick={fetchSeats}
                  disabled={bookingLoading || loading}
                  title="Refresh seat availability"
                >
                  <RefreshCw size={17} />
                </button>

              </div>

              {/* SEAT LEGEND */}

              <div className="seat-legend">

                <div>
                  <span className="legend-seat available"></span>
                  Available
                </div>

                <div>
                  <span className="legend-seat selected"></span>
                  Selected
                </div>

                <div>
                  <span className="legend-seat booked"></span>
                  Booked
                </div>

              </div>

              {/* BUS LAYOUT */}

              <div className="bus-seat-layout">

                <div className="bus-driver">
                  <span>DRIVER</span>

                  <BusFront size={25} />
                </div>

                <div className="bus-seats-grid">

                  {seats.map((seat) => {

                    const isSelected = selectedSeats.includes(
                      seat.seatNumber
                    );

                    const seatClass =
                      seat.status === "booked"
                        ? "booked"
                        : isSelected
                        ? "selected"
                        : "available";

                    return (
                      <button
                        key={seat.seatNumber}
                        type="button"
                        className={`bus-seat ${seatClass}`}
                        disabled={
                          seat.status !== "available" ||
                          bookingLoading
                        }
                        onClick={() => toggleSeat(seat)}
                        title={`${seat.seatNumber} - ${seat.status}`}
                      >
                        <Armchair size={23} />

                        <span>{seat.seatNumber}</span>
                      </button>
                    );
                  })}

                </div>

                {seats.length === 0 && (
                  <p className="no-seats-message">
                    No seats available.
                  </p>
                )}

                <div className="bus-rear">
                  BUS REAR
                </div>

              </div>

            </div>

            {/* BOOKING SUMMARY */}

            <aside className="seat-summary-card">

              <h2>Booking Summary</h2>

              <div className="summary-item">

                <span>Journey Date</span>

                <strong>{journeyDate}</strong>

              </div>

              <div className="summary-item">

                <span>Selected Seats</span>

                <strong>{selectedSeats.length}</strong>

              </div>

              <div className="summary-item">

                <span>Seat Numbers</span>

                <strong>
                  {selectedSeats.length > 0
                    ? selectedSeats.join(", ")
                    : "None"}
                </strong>

              </div>

              <div className="summary-item">

                <span>Price per Seat</span>

                <strong>
                  ₹{Number(route?.fare || 0).toLocaleString("en-IN")}
                </strong>

              </div>

              <div className="summary-total">

                <span>Total Amount</span>

                <strong>
                  <IndianRupee size={19} />

                  {totalFare.toLocaleString("en-IN")}
                </strong>

              </div>

              <button
                className="confirm-booking-button"
                onClick={handleBooking}
                disabled={
                  selectedSeats.length === 0 ||
                  bookingLoading ||
                  !!success
                }
              >
                {bookingLoading
                  ? "Processing..."
                  : "Confirm Booking"}
              </button>

              <p className="seat-summary-note">
                Maximum 6 seats per booking.
              </p>

            </aside>

          </section>

          {/* FOOTER */}

          <footer className="seat-footer">
            © {new Date().getFullYear()} BusBuddy AI. Travel Smarter.
          </footer>

        </div>

      </main>

    </div>
  );
}

export default SeatSelection;
