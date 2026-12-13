
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  BusFront,
  LayoutDashboard,
  Route,
  Navigation,
  UserRound,
  Settings,
  LogOut,
  Menu,
  X,
  CalendarDays,
  Users,
  IndianRupee,
  RefreshCw,
  XCircle,
  Ticket,
  MapPin,
  ArrowLeft,
  Clock,
  Armchair,
  CheckCircle,
  AlertCircle,
  QrCode,
  Download,
} from "lucide-react";

import api from "../services/api";
import "./MyBookings.css";

function MyBookings() {
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [user, setUser] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [cancellingId, setCancellingId] = useState("");
  const [pdfDownloadingId, setPdfDownloadingId] = useState("");

  const [menuOpen, setMenuOpen] = useState(false);

  // QR ticket states
  const [ticket, setTicket] = useState(null);
  const [ticketError, setTicketError] = useState("");
  const [ticketLoadingId, setTicketLoadingId] = useState("");

  // ========================================
  // FETCH BOOKINGS
  // ========================================

  const fetchBookings = useCallback(
    async (showLoading = true) => {
      try {
        if (showLoading) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }

        setError("");

        const response = await api.get("/bookings/my-bookings");

        setBookings(response.data.bookings || []);
      } catch (err) {
        if (err.response?.status === 401) {
          sessionStorage.removeItem("busbuddy-token");
          sessionStorage.removeItem("busbuddy-user");
          navigate("/login");
          return;
        }

        setError(
          err.response?.data?.message ||
            "Unable to load your bookings. Please try again."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [navigate]
  );

  // ========================================
  // FETCH PROFILE AND BOOKINGS
  // ========================================

  useEffect(() => {
    fetchBookings();

    const fetchProfile = async () => {
      try {
        const response = await api.get("/users/profile");

        setUser(response.data.user);
      } catch (err) {
        if (err.response?.status === 401) {
          sessionStorage.removeItem("busbuddy-token");
          sessionStorage.removeItem("busbuddy-user");
          navigate("/login");
          return;
        }

        const savedUser = sessionStorage.getItem("busbuddy-user");

        if (savedUser) {
          try {
            setUser(JSON.parse(savedUser));
          } catch {
            setUser(null);
          }
        }
      }
    };

    fetchProfile();
  }, [fetchBookings, navigate]);

  // ========================================
  // LOGOUT
  // ========================================

  const handleLogout = () => {
    sessionStorage.removeItem("busbuddy-token");
    sessionStorage.removeItem("busbuddy-user");

    navigate("/login");
  };

  // ========================================
  // CANCEL BOOKING
  // ========================================

  const handleCancel = async (bookingId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

    try {
      setCancellingId(bookingId);
      setError("");
      setMessage("");

      const response = await api.patch(
        `/bookings/${bookingId}/cancel`
      );

      setBookings((previousBookings) =>
        previousBookings.map((booking) =>
          booking._id === bookingId
            ? {
                ...booking,
                status: "cancelled",
              }
            : booking
        )
      );

      if (ticket?.bookingId === bookingId) {
        setTicket(null);
      }

      setMessage(
        response.data.message ||
          "Booking cancelled successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to cancel this booking."
      );
    } finally {
      setCancellingId("");
    }
  };

  // ========================================
  // GENERATE AND VIEW QR TICKET
  // ========================================

  const handleViewTicket = async (bookingId) => {
    try {
      setTicketLoadingId(bookingId);
      setTicketError("");
      setTicket(null);

      const response = await api.get(
        `/bookings/${bookingId}/ticket`
      );

      setTicket(response.data.ticket);
    } catch (err) {
      setTicketError(
        err.response?.data?.message ||
          "Unable to generate your digital ticket."
      );
    } finally {
      setTicketLoadingId("");
    }
  };

  // ========================================
  // DOWNLOAD PDF TICKET
  // ========================================

  const handleDownloadPDF = async (bookingId) => {
    try {
      setPdfDownloadingId(bookingId);
      setError("");
      setMessage("");

      const response = await api.get(
        `/bookings/${bookingId}/ticket/pdf`,
        {
          responseType: "blob",
        }
      );

      const pdfBlob = new Blob([response.data], {
        type: "application/pdf",
      });

      const downloadUrl = window.URL.createObjectURL(pdfBlob);

      const booking = bookings.find(
        (item) => item._id === bookingId
      );

      const reference = (
        booking?.bookingReference || bookingId
      ).replace(/[^a-zA-Z0-9_-]/g, "-");

      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = `BusBuddy-Ticket-${reference}.pdf`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      window.URL.revokeObjectURL(downloadUrl);

      setMessage("Your PDF ticket has been downloaded successfully.");
    } catch (err) {
      let errorMessage =
        "Unable to download your PDF ticket. Please try again.";

      if (err.response?.data instanceof Blob) {
        try {
          const errorText = await err.response.data.text();
          const errorData = JSON.parse(errorText);

          errorMessage =
            errorData.message || errorMessage;
        } catch {
          // Keep the default error message.
        }
      } else {
        errorMessage =
          err.response?.data?.message || errorMessage;
      }

      setError(errorMessage);
    } finally {
      setPdfDownloadingId("");
    }
  };

  // ========================================
  // CLOSE TICKET MODAL
  // ========================================

  const closeTicket = () => {
    setTicket(null);
    setTicketError("");
  };

  // ========================================
  // FORMAT JOURNEY DATE
  // ========================================

  const formatJourneyDate = (date) => {
    if (!date) {
      return "Date unavailable";
    }

    const dateString = String(date).slice(0, 10);

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(
      dateString
    );

    if (match) {
      const [, year, month, day] = match;

      const localDate = new Date(
        Number(year),
        Number(month) - 1,
        Number(day)
      );

      if (
        localDate.getFullYear() !== Number(year) ||
        localDate.getMonth() !== Number(month) - 1 ||
        localDate.getDate() !== Number(day)
      ) {
        return "Date unavailable";
      }

      return localDate.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    }

    return "Date unavailable";
  };

  // ========================================
  // FORMAT BOOKING CREATED DATE
  // ========================================

  const formatBookedDate = (date) => {
    if (!date) return "Date unavailable";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Date unavailable";
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // ========================================
  // FORMAT FARE
  // ========================================

  const formatFare = (fare) => {
    return Number(fare || 0).toLocaleString("en-IN");
  };

  // ========================================
  // SUMMARY COUNTS
  // ========================================

  const confirmedBookings = bookings.filter(
    (booking) => booking.status === "confirmed"
  );

  const cancelledBookings = bookings.filter(
    (booking) => booking.status === "cancelled"
  );

  // ========================================
  // MAIN PAGE
  // ========================================

  return (
    <div className="my-bookings-layout">

      {/* SIDEBAR */}

      <aside
        className={`bookings-sidebar ${
          menuOpen ? "bookings-sidebar-open" : ""
        }`}
      >
        <div className="bookings-sidebar-brand">
          <div className="bookings-brand-icon">
            <BusFront size={25} />
          </div>

          <span>
            BusBuddy <strong>AI</strong>
          </span>

          <button
            className="bookings-sidebar-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <div className="bookings-sidebar-title">
          MENU
        </div>

        <nav className="bookings-sidebar-nav">
          <Link
            to="/dashboard"
            className="bookings-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </Link>

          <Link
            to="/search-routes"
            className="bookings-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Route size={19} />
            <span>Find Routes</span>
          </Link>

          <Link
            to="/live-tracking"
            className="bookings-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Navigation size={19} />
            <span>Live Tracking</span>
          </Link>

          <Link
            to="/my-bookings"
            className="bookings-sidebar-link active"
            onClick={() => setMenuOpen(false)}
          >
            <Ticket size={19} />
            <span>My Bookings</span>
          </Link>
        </nav>

        <div className="bookings-sidebar-title bookings-account-title">
          ACCOUNT
        </div>

        <nav className="bookings-sidebar-nav">
          <Link
            to="/dashboard#profile"
            className="bookings-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <UserRound size={19} />
            <span>My Profile</span>
          </Link>

          <Link
            to="/dashboard#settings"
            className="bookings-sidebar-link"
            onClick={() => setMenuOpen(false)}
          >
            <Settings size={19} />
            <span>Settings</span>
          </Link>
        </nav>

        {/* SIDEBAR USER */}

        <div className="bookings-sidebar-bottom">
          <div className="bookings-sidebar-user">
            <div className="bookings-user-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div className="bookings-sidebar-user-info">
              <strong>{user?.name || "User"}</strong>
              <span>{user?.email || ""}</span>
            </div>
          </div>

          <button
            className="bookings-logout-button"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="my-bookings-main">

        {/* HEADER */}

        <header className="my-bookings-topbar">
          <div className="my-bookings-topbar-left">
            <button
              className="bookings-mobile-menu"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={23} />
            </button>

            <div>
              <h1>My Bookings</h1>
              <p>Manage and view your bus reservations.</p>
            </div>
          </div>

          <div className="bookings-header-profile">
            <div className="bookings-header-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div>
              <strong>{user?.name || "User"}</strong>
              <span>Passenger</span>
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}

        <div className="my-bookings-content">
          <Link to="/dashboard" className="back-dashboard">
            <ArrowLeft size={18} />
            Back to Dashboard
          </Link>

          {/* PAGE TITLE */}

          <div className="bookings-page-heading">
            <div className="bookings-heading-icon">
              <Ticket size={27} />
            </div>

            <div>
              <h2>My Bookings</h2>
              <p>
                View your journey details and manage reservations.
              </p>
            </div>
          </div>

          {/* ERROR MESSAGE */}

          {error && (
            <div className="booking-alert booking-error">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          {/* SUCCESS MESSAGE */}

          {message && (
            <div className="booking-alert booking-success">
              <CheckCircle size={18} />
              {message}
            </div>
          )}

          {loading ? (
            <div className="my-bookings-loading">
              <div className="booking-spinner"></div>
              <p>Loading your bookings...</p>
            </div>
          ) : (
            <>
              {/* BOOKING SUMMARY */}

              <div className="bookings-summary">
                <div>
                  <span>Total Bookings</span>
                  <h2>{bookings.length}</h2>
                </div>

                <div>
                  <span>Confirmed</span>
                  <h2>{confirmedBookings.length}</h2>
                </div>

                <div>
                  <span>Cancelled</span>
                  <h2>{cancelledBookings.length}</h2>
                </div>

                <button
                  className="refresh-bookings"
                  onClick={() => fetchBookings(false)}
                  disabled={refreshing}
                  title="Refresh bookings"
                >
                  <RefreshCw
                    size={17}
                    className={
                      refreshing ? "booking-refresh-spin" : ""
                    }
                  />

                  {refreshing ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {/* EMPTY STATE */}

              {bookings.length === 0 ? (
                <div className="no-bookings">
                  <div className="no-bookings-icon">
                    <BusFront size={42} />
                  </div>

                  <h2>No bookings yet</h2>

                  <p>
                    You have not booked any buses yet.
                    Search for a route and book your first journey.
                  </p>

                  <Link
                    to="/search-routes"
                    className="find-bus-link"
                  >
                    Find a Bus
                  </Link>
                </div>
              ) : (
                /* BOOKING LIST */

                <div className="booking-list">
                  {bookings.map((booking) => {
                    const route = booking.route;
                    const bus = route?.bus;

                    const isConfirmed =
                      booking.status === "confirmed";

                    return (
                      <article
                        className="booking-card"
                        key={booking._id}
                      >
                        {/* BOOKING HEADER */}

                        <div className="booking-card-top">
                          <div className="booking-company">
                            <div className="booking-bus-icon">
                              <BusFront size={23} />
                            </div>

                            <div>
                              <h3>
                                {bus?.operator || "Bus Operator"}
                              </h3>

                              <span>
                                {bus?.busNumber ||
                                  "Bus details unavailable"}
                              </span>
                            </div>
                          </div>

                          <span
                            className={`booking-status ${
                              isConfirmed
                                ? "status-confirmed"
                                : "status-cancelled"
                            }`}
                          >
                            {booking.status}
                          </span>
                        </div>

                        {/* ROUTE DETAILS */}

                        <div className="booking-route">
                          <div className="booking-location">
                            <MapPin size={18} />

                            <div>
                              <small>FROM</small>
                              <strong>
                                {route?.source || "Unavailable"}
                              </strong>
                            </div>
                          </div>

                          <div className="booking-route-line">
                            <span></span>
                          </div>

                          <div className="booking-location">
                            <MapPin size={18} />

                            <div>
                              <small>TO</small>
                              <strong>
                                {route?.destination || "Unavailable"}
                              </strong>
                            </div>
                          </div>
                        </div>

                        {/* BOOKING INFORMATION */}

                        <div className="booking-details">
                          <div>
                            <Ticket size={17} />
                            <span>
                              Booking ID:{" "}
                              <strong>
                                {booking.bookingReference || "Unavailable"}
                              </strong>
                            </span>
                          </div>

                          <div>
                            <CalendarDays size={17} />
                            <span>
                              Journey Date:{" "}
                              <strong>
                                {formatJourneyDate(booking.journeyDate)}
                              </strong>
                            </span>
                          </div>

                          <div>
                            <Armchair size={17} />
                            <span>
                              Seat Numbers:{" "}
                              <strong>
                                {booking.seatNumbers?.length
                                  ? booking.seatNumbers.join(", ")
                                  : "Unavailable"}
                              </strong>
                            </span>
                          </div>

                          <div>
                            <Users size={17} />
                            <span>
                              Passengers:{" "}
                              <strong>{booking.seats}</strong>
                            </span>
                          </div>

                          <div>
                            <Clock size={17} />
                            <span>
                              Departure:{" "}
                              <strong>
                                {route?.departureTime || "Unavailable"}
                              </strong>
                            </span>
                          </div>

                          <div>
                            <CalendarDays size={17} />
                            <span>
                              Booked On:{" "}
                              <strong>
                                {formatBookedDate(booking.createdAt)}
                              </strong>
                            </span>
                          </div>

                          <div>
                            <IndianRupee size={17} />
                            <span>
                              Total Fare:{" "}
                              <strong>
                                ₹{formatFare(booking.totalFare)}
                              </strong>
                            </span>
                          </div>

                          <div>
                            <BusFront size={17} />
                            <span>
                              Bus Type:{" "}
                              <strong>
                                {bus?.busType || "Unavailable"}
                              </strong>
                            </span>
                          </div>
                        </div>

                        {/* BOOKING FOOTER */}

                        <div className="booking-card-bottom">
                          <span>
                            {isConfirmed
                              ? "Your reservation is confirmed."
                              : "This reservation has been cancelled."}
                          </span>

                          {isConfirmed && (
                            <div className="booking-actions">

                              {/* TRACK BUS AND ETA */}

                              <Link
                                to={`/live-tracking?bookingId=${booking._id}`}
                                className="track-booking-button"
                              >
                                <Navigation size={17} />
                                Track Bus & ETA
                              </Link>

                              {/* VIEW QR TICKET */}

                              <button
                                className="view-ticket-button"
                                onClick={() =>
                                  handleViewTicket(booking._id)
                                }
                                disabled={
                                  ticketLoadingId === booking._id
                                }
                              >
                                <QrCode size={17} />

                                {ticketLoadingId === booking._id
                                  ? "Generating..."
                                  : "View E-Ticket"}
                              </button>

                              {/* DOWNLOAD PDF TICKET */}

                              <button
                                type="button"
                                className="ticket-download-button"
                                onClick={() =>
                                  handleDownloadPDF(booking._id)
                                }
                                disabled={
                                  pdfDownloadingId === booking._id
                                }
                              >
                                <Download size={17} />

                                {pdfDownloadingId === booking._id
                                  ? "Downloading..."
                                  : "Download PDF"}
                              </button>

                              {/* CANCEL BOOKING */}

                              <button
                                className="cancel-booking-button"
                                onClick={() =>
                                  handleCancel(booking._id)
                                }
                                disabled={
                                  cancellingId === booking._id
                                }
                              >
                                <XCircle size={17} />

                                {cancellingId === booking._id
                                  ? "Cancelling..."
                                  : "Cancel Booking"}
                              </button>

                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* FOOTER */}

          <footer className="bookings-footer">
            © {new Date().getFullYear()} BusBuddy AI. Travel Smarter.
          </footer>
        </div>
      </main>

      {/* =====================================
          QR TICKET MODAL
      ===================================== */}

      {(ticket || ticketError) && (
        <div
          className="ticket-modal-backdrop"
          onClick={closeTicket}
        >
          <section
            className="ticket-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ticket-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="ticket-modal-close"
              onClick={closeTicket}
              aria-label="Close ticket"
            >
              <X size={21} />
            </button>

            {ticketError ? (
              <div className="ticket-modal-error">
                <AlertCircle size={35} />

                <h2>Ticket unavailable</h2>

                <p>{ticketError}</p>

                <button onClick={closeTicket}>
                  Close
                </button>
              </div>
            ) : ticket ? (
              <>
                <div className="ticket-modal-heading">
                  <div className="ticket-modal-icon">
                    <Ticket size={25} />
                  </div>

                  <div>
                    <h2 id="ticket-modal-title">
                      Your E-Ticket
                    </h2>

                    <p>
                      Keep this QR code ready when boarding.
                    </p>
                  </div>
                </div>

                <div className="ticket-qr-wrap">
                  <img
                    src={ticket.qrCode}
                    alt="BusBuddy digital ticket QR code"
                    className="ticket-qr-image"
                  />

                  <span className="ticket-verified-label">
                    <CheckCircle size={15} />
                    Booking confirmed
                  </span>
                </div>

                <div className="ticket-reference">
                  <span>BOOKING REFERENCE</span>

                  <strong>
                    {ticket.bookingReference}
                  </strong>
                </div>

                <div className="ticket-modal-details">
                  <div>
                    <span>Journey</span>
                    <strong>
                      {ticket.route?.source || "—"} →{" "}
                      {ticket.route?.destination || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Travel Date</span>
                    <strong>
                      {formatJourneyDate(ticket.journeyDate)}
                    </strong>
                  </div>

                  <div>
                    <span>Bus Number</span>
                    <strong>
                      {ticket.bus?.busNumber || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Departure</span>
                    <strong>
                      {ticket.route?.departureTime || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Seats</span>
                    <strong>
                      {ticket.seatNumbers?.join(", ") || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Total Fare</span>
                    <strong>
                      ₹{formatFare(ticket.totalFare)}
                    </strong>
                  </div>
                </div>

                {/* DOWNLOAD PDF */}

                <button
                  type="button"
                  className="ticket-download-button"
                  onClick={() =>
                    handleDownloadPDF(ticket.bookingId)
                  }
                  disabled={
                    pdfDownloadingId === ticket.bookingId
                  }
                >
                  <Download size={17} />

                  {pdfDownloadingId === ticket.bookingId
                    ? "Downloading PDF..."
                    : "Download PDF Ticket"}
                </button>

                {/* DOWNLOAD QR IMAGE */}

                <a
                  className="ticket-download-button"
                  href={ticket.qrCode}
                  download={`BusBuddy-${ticket.bookingReference}.png`}
                >
                  <QrCode size={17} />
                  Download QR Code
                </a>

                <p className="ticket-modal-note">
                  This QR code is your signed ticket.
                  Do not share it with others.
                </p>
              </>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}

export default MyBookings;
