
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Bus,
  Users,
  CheckCircle2,
  Clock,
  Ticket,
  Search,
  RefreshCw,
  LogOut,
  MapPin,
  QrCode,
  AlertCircle,
  CalendarDays,
  Armchair
} from "lucide-react";

import api from "../services/api";
import "./DriverBoarding.css";

function DriverBoarding() {
  const navigate = useNavigate();
  const requestInProgress = useRef(false);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [lastUpdated, setLastUpdated] = useState(null);

  // ==========================================
  // FETCH DRIVER MANIFEST
  // ==========================================

  const fetchManifest = useCallback(async (isRefresh = false) => {
    if (requestInProgress.current) return;

    requestInProgress.current = true;

    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const response = await api.get("/bookings/driver-manifest");

      setData(response.data);
      setLastUpdated(new Date());
      setError("");

    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem("busbuddy-token");
        sessionStorage.removeItem("busbuddy-user");
        navigate("/login");
        return;
      }

      setError(
        err.response?.data?.message ||
        "Unable to load boarding information. Please try again."
      );

    } finally {
      requestInProgress.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);

  // ==========================================
  // AUTOMATIC REFRESH EVERY 10 SECONDS
  // ==========================================

  useEffect(() => {
    fetchManifest();

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchManifest(true);
      }
    }, 10000);

    return () => {
      window.clearInterval(interval);
    };
  }, [fetchManifest]);

  // ==========================================
  // SUMMARY
  // ==========================================

  const summary = data?.summary || {
    totalBookings: 0,
    totalSeats: 0,
    boardedBookings: 0,
    boardedSeats: 0,
    pendingBookings: 0,
    pendingSeats: 0
  };

  const progress = summary.totalSeats > 0
    ? Math.round((summary.boardedSeats / summary.totalSeats) * 100)
    : 0;

  // ==========================================
  // FILTER PASSENGERS
  // ==========================================

  const filteredBookings = useMemo(() => {
    const bookings = Array.isArray(data?.bookings)
      ? data.bookings
      : [];

    return bookings.filter((booking) => {
      const searchText = search.toLowerCase();

      const passengerName =
        booking.passenger?.name?.toLowerCase() || "";

      const bookingReference =
        booking.bookingReference?.toLowerCase() || "";

      const busNumber =
        booking.bus?.busNumber?.toLowerCase() || "";

      const seats =
        (booking.seatNumbers || []).join(" ").toLowerCase();

      const matchesSearch =
        passengerName.includes(searchText) ||
        bookingReference.includes(searchText) ||
        busNumber.includes(searchText) ||
        seats.includes(searchText);

      const matchesFilter =
        filter === "all" ||
        booking.boardingStatus === filter;

      return matchesSearch && matchesFilter;
    });
  }, [data, search, filter]);

  // ==========================================
  // SEAT-WISE BOARDING INFORMATION
  // ==========================================

  const seatGroups = useMemo(() => {
    const bookings = Array.isArray(data?.bookings)
      ? data.bookings
      : [];

    const groups = new Map();

    bookings.forEach((booking) => {
      const busNumber = booking.bus?.busNumber || "Bus";
      const source = booking.route?.source || "Unknown";
      const destination = booking.route?.destination || "Unknown";

      const groupKey = `${busNumber}-${source}-${destination}`;

      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          key: groupKey,
          busNumber,
          route: `${source} → ${destination}`,
          seats: []
        });
      }

      (booking.seatNumbers || []).forEach((seatNumber) => {
        groups.get(groupKey).seats.push({
          seatNumber,
          passengerName:
            booking.passenger?.name || "Passenger",
          bookingReference:
            booking.bookingReference || "N/A",
          status:
            booking.boardingStatus === "boarded"
              ? "boarded"
              : "pending"
        });
      });
    });

    return Array.from(groups.values()).map((group) => ({
      ...group,
      seats: group.seats.sort((a, b) =>
        String(a.seatNumber).localeCompare(
          String(b.seatNumber),
          undefined,
          { numeric: true }
        )
      )
    }));
  }, [data]);

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    sessionStorage.removeItem("busbuddy-token");
    sessionStorage.removeItem("busbuddy-user");
    navigate("/login");
  };

  // ==========================================
  // FORMAT DATE
  // ==========================================

  const formatDate = (date) => {
    if (!date) return "Not available";

    const dateString = String(date).slice(0, 10);
    const parsedDate = new Date(`${dateString}T00:00:00`);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not available";
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  };

  // ==========================================
  // FORMAT TIME
  // ==========================================

  const formatTime = (date) => {
    if (!date) return "Not checked in";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Not checked in";
    }

    return parsedDate.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const formatLastUpdated = () => {
    if (!lastUpdated) return "Waiting for first update";

    return lastUpdated.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  };

  // ==========================================
  // MAIN PAGE
  // ==========================================

  return (
    <div className="boarding-page">

      {/* Sidebar */}
      <aside className="boarding-sidebar">

        <Link to="/driver-tracking" className="boarding-brand">
          <div className="boarding-brand-icon">
            <Bus size={24} />
          </div>

          <div>
            <h2>BusBuddy <span>AI</span></h2>
            <p>Driver Portal</p>
          </div>
        </Link>

        <div className="boarding-menu-label">
          MAIN MENU
        </div>

        <nav className="boarding-nav">

          <Link to="/driver-tracking">
            <MapPin size={19} />
            Driver GPS
          </Link>

          <Link to="/driver-scan">
            <QrCode size={19} />
            Scan Passenger QR
          </Link>

          <Link to="/driver-boarding" className="active">
            <Users size={19} />
            Boarding Dashboard
          </Link>

        </nav>

        <div className="boarding-sidebar-bottom">

          <div className="boarding-driver-profile">
            <div className="boarding-profile-icon">
              <Users size={18} />
            </div>

            <div>
              <strong>Driver Account</strong>
              <span>Boarding Control</span>
            </div>
          </div>

          <button
            className="boarding-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Logout
          </button>

        </div>

      </aside>

      {/* Main Content */}
      <main className="boarding-main">

        {/* Header */}
        <header className="boarding-header">

          <div>
            <span className="boarding-eyebrow">
              BUSBUDDY AI / DRIVER PORTAL
            </span>

            <h1>Boarding Dashboard</h1>

            <p>
              Monitor passenger check-ins and boarding status.
            </p>
          </div>

          <div className="boarding-header-actions">

            <button
              className="boarding-refresh"
              onClick={() => fetchManifest(true)}
              disabled={refreshing}
            >
              <RefreshCw
                size={17}
                className={refreshing ? "boarding-spin" : ""}
              />

              {refreshing ? "Refreshing..." : "Refresh"}
            </button>

            <Link
              to="/driver-scan"
              className="boarding-scan-button"
            >
              <QrCode size={17} />
              Scan Ticket
            </Link>

          </div>

        </header>

        {/* Automatic Update Information */}
        <div className="boarding-sync-info">
          <div className="boarding-sync-left">
            <span className="boarding-live-dot"></span>

            <strong>Automatic Updates Active</strong>

            <span>Every 10 seconds</span>
          </div>

          <div className="boarding-sync-time">
            Last synced: {formatLastUpdated()}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="boarding-error">
            <AlertCircle size={19} />

            <span>{error}</span>

            <button onClick={() => fetchManifest(true)}>
              Try Again
            </button>
          </div>
        )}

        {loading ? (
          <div className="boarding-loading">
            <RefreshCw size={30} className="boarding-spin" />
            <p>Loading passenger boarding details...</p>
          </div>
        ) : (
          <>

            {/* Journey Information */}
            <section className="boarding-journey">

              <div className="boarding-journey-icon">
                <CalendarDays size={25} />
              </div>

              <div>
                <span>JOURNEY DATE</span>

                <h2>{formatDate(data?.journeyDate)}</h2>

                <p>Today's passenger boarding information</p>
              </div>

              <div className="boarding-journey-status">
                <span className="boarding-live-dot"></span>
                Live Manifest
              </div>

            </section>

            {/* Statistics */}
            <section className="boarding-stats">

              <div className="boarding-stat-card">
                <div className="boarding-stat-icon blue">
                  <Ticket size={22} />
                </div>

                <span>Total Bookings</span>
                <strong>{summary.totalBookings}</strong>
                <small>Confirmed bookings</small>
              </div>

              <div className="boarding-stat-card">
                <div className="boarding-stat-icon purple">
                  <Users size={22} />
                </div>

                <span>Total Passengers</span>
                <strong>{summary.totalSeats}</strong>
                <small>Booked seats</small>
              </div>

              <div className="boarding-stat-card">
                <div className="boarding-stat-icon green">
                  <CheckCircle2 size={22} />
                </div>

                <span>Boarded</span>
                <strong>{summary.boardedSeats}</strong>
                <small>
                  {summary.boardedBookings} bookings checked in
                </small>
              </div>

              <div className="boarding-stat-card">
                <div className="boarding-stat-icon orange">
                  <Clock size={22} />
                </div>

                <span>Pending</span>
                <strong>{summary.pendingSeats}</strong>
                <small>
                  {summary.pendingBookings} bookings waiting
                </small>
              </div>

            </section>

            {/* Boarding Progress */}
            <section className="boarding-progress-card">

              <div className="boarding-progress-heading">
                <div>
                  <h2>Boarding Progress</h2>
                  <p>Passenger check-in completion</p>
                </div>

                <strong>{progress}%</strong>
              </div>

              <div className="boarding-progress-track">
                <div
                  className="boarding-progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="boarding-progress-footer">
                <span>
                  {summary.boardedSeats} passengers boarded
                </span>

                <span>
                  {summary.pendingSeats} passengers remaining
                </span>
              </div>

            </section>

            {/* Seat-wise Boarding View */}
            <section className="boarding-seat-map-card">

              <div className="boarding-list-heading">
                <div>
                  <h2>Seat-wise Boarding Status</h2>
                  <p>
                    See which booked seats have boarded.
                  </p>
                </div>
              </div>

              <div className="boarding-seat-legend">
                <span>
                  <i className="seat-legend-box boarded"></i>
                  Boarded
                </span>

                <span>
                  <i className="seat-legend-box pending"></i>
                  Pending
                </span>
              </div>

              {seatGroups.length === 0 ? (
                <div className="boarding-empty">
                  <Armchair size={35} />
                  <h3>No booked seats available</h3>
                  <p>
                    Seat information will appear when confirmed
                    passenger bookings are available.
                  </p>
                </div>
              ) : (
                <div className="boarding-seat-groups">

                  {seatGroups.map((group) => (
                    <div
                      className="boarding-seat-group"
                      key={group.key}
                    >

                      <div className="boarding-seat-group-heading">
                        <div>
                          <strong>{group.busNumber}</strong>
                          <small>{group.route}</small>
                        </div>

                        <span>
                          {group.seats.length} booked seats
                        </span>
                      </div>

                      <div className="boarding-seat-grid">

                        {group.seats.map((seat, index) => (
                          <div
                            key={`${seat.seatNumber}-${index}`}
                            className={`boarding-seat-tile ${seat.status}`}
                            title={`${seat.passengerName} - ${seat.status}`}
                          >
                            <Armchair size={19} />

                            <strong>{seat.seatNumber}</strong>

                            <small>{seat.passengerName}</small>

                            <span>
                              {seat.status === "boarded"
                                ? "Boarded"
                                : "Pending"}
                            </span>
                          </div>
                        ))}

                      </div>

                    </div>
                  ))}

                </div>
              )}

            </section>

            {/* Passenger List */}
            <section className="boarding-list-card">

              <div className="boarding-list-heading">

                <div>
                  <h2>Passenger Manifest</h2>
                  <p>
                    View passenger details and boarding status.
                  </p>
                </div>

                <span className="boarding-count">
                  {filteredBookings.length} Results
                </span>

              </div>

              {/* Search and Filter */}
              <div className="boarding-toolbar">

                <div className="boarding-search">
                  <Search size={18} />

                  <input
                    type="text"
                    placeholder="Search passenger, booking or seat..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="boarding-filter"
                >
                  <option value="all">All Passengers</option>
                  <option value="boarded">Boarded</option>
                  <option value="pending">Pending</option>
                </select>

              </div>

              {/* Passenger Table */}
              {filteredBookings.length === 0 ? (
                <div className="boarding-empty">
                  <Users size={35} />
                  <h3>No passengers found</h3>
                  <p>
                    No matching bookings are available for today's journey.
                  </p>
                </div>
              ) : (
                <div className="boarding-table-wrapper">

                  <table className="boarding-table">

                    <thead>
                      <tr>
                        <th>PASSENGER</th>
                        <th>BOOKING ID</th>
                        <th>BUS / ROUTE</th>
                        <th>SEATS</th>
                        <th>BOARDING TIME</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredBookings.map((booking) => (
                        <tr key={booking._id}>

                          <td>
                            <div className="boarding-passenger">

                              <div className="boarding-passenger-avatar">
                                {booking.passenger?.name
                                  ?.charAt(0)
                                  ?.toUpperCase() || "P"}
                              </div>

                              <div>
                                <strong>
                                  {booking.passenger?.name || "Passenger"}
                                </strong>

                                <small>
                                  {booking.passenger?.email || "No email"}
                                </small>
                              </div>

                            </div>
                          </td>

                          <td>
                            <strong className="boarding-reference">
                              {booking.bookingReference || "N/A"}
                            </strong>
                          </td>

                          <td>
                            <div className="boarding-route">
                              <strong>
                                {booking.bus?.busNumber || "N/A"}
                              </strong>

                              <small>
                                {booking.route?.source || "N/A"} →{" "}
                                {booking.route?.destination || "N/A"}
                              </small>
                            </div>
                          </td>

                          <td>
                            <div className="boarding-seat">
                              <Armchair size={16} />
                              {booking.seatNumbers?.join(", ") || "N/A"}
                            </div>
                          </td>

                          <td>
                            <span className="boarding-time">
                              {formatTime(booking.checkedInAt)}
                            </span>
                          </td>

                          <td>
                            <span
                              className={`boarding-status ${
                                booking.boardingStatus === "boarded"
                                  ? "boarded"
                                  : "pending"
                              }`}
                            >
                              {booking.boardingStatus === "boarded" ? (
                                <CheckCircle2 size={14} />
                              ) : (
                                <Clock size={14} />
                              )}

                              {booking.boardingStatus === "boarded"
                                ? "Boarded"
                                : "Pending"}
                            </span>
                          </td>

                        </tr>
                      ))}
                    </tbody>

                  </table>

                </div>
              )}

            </section>

            {/* Bottom Note */}
            <div className="boarding-note">
              <AlertCircle size={18} />

              <p>
                Boarding information refreshes automatically every
                10 seconds. A passenger's status changes after a
                successful QR ticket scan. Seat tiles show booked
                seats only; unbooked seats are not displayed here.
              </p>
            </div>

          </>
        )}

      </main>

    </div>
  );
}

export default DriverBoarding;
