import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BusFront, Route, Plus, Trash2, LogOut, RefreshCw,
  LayoutDashboard, AlertCircle, CheckCircle, Menu, X,
  Users, UserCheck, UserX
} from "lucide-react";
import api from "../services/api";
import "./AdminDashboard.css";

function AdminDashboard() {
  const navigate = useNavigate();

  const [buses, setBuses] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [selectedDrivers, setSelectedDrivers] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const [busForm, setBusForm] = useState({
    busNumber: "",
    operator: "",
    busType: "Non-AC",
    capacity: "",
    amenities: ""
  });

  const [routeForm, setRouteForm] = useState({
    bus: "",
    source: "",
    destination: "",
    stops: "",
    distance: "",
    duration: "",
    fare: "",
    departureTime: "",
    arrivalTime: "",
    operatingDays: [
      "Monday", "Tuesday", "Wednesday", "Thursday",
      "Friday", "Saturday", "Sunday"
    ]
  });

  const days = [
    "Monday", "Tuesday", "Wednesday", "Thursday",
    "Friday", "Saturday", "Sunday"
  ];

  const loadData = async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      setError("");

      const [
        assignmentResponse,
        routeResponse,
        driverResponse
      ] = await Promise.all([
        api.get("/drivers/assignments"),
        api.get("/routes"),
        api.get("/drivers")
      ]);

      const busList = assignmentResponse.data.buses || [];
      const driverList = driverResponse.data.drivers || [];

      const assignedBusByDriver = {};

      busList.forEach((bus) => {
        const driver = bus.assignedDriver;

        if (
          driver &&
          typeof driver === "object" &&
          driver._id
        ) {
          assignedBusByDriver[driver._id] = bus.busNumber;
        }
      });

      setBuses(busList);
      setRoutes(routeResponse.data.routes || []);

      setDrivers(
        driverList.map((driver) => ({
          ...driver,
          assignedBus:
            assignedBusByDriver[driver._id] || null
        }))
      );

      setRouteForm((previous) => ({
        ...previous,
        bus: previous.bus || busList[0]?._id || ""
      }));

    } catch (err) {
      if (
        err.response?.status === 401 ||
        err.response?.status === 403
      ) {
        setError(
          "Admin access is required. Please sign in with an admin account."
        );
      } else {
        setError(
          err.response?.data?.message ||
          "Unable to load admin data. Check your backend."
        );
      }
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleBusChange = (e) => {
    setBusForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value
    }));
  };

  const handleRouteChange = (e) => {
    setRouteForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value
    }));
  };

  const handleDayChange = (day) => {
    setRouteForm((previous) => ({
      ...previous,
      operatingDays: previous.operatingDays.includes(day)
        ? previous.operatingDays.filter(
            (item) => item !== day
          )
        : [...previous.operatingDays, day]
    }));
  };

  const handleAddBus = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");

    try {
      setSaving(true);

      await api.post("/buses", {
        ...busForm,
        capacity: Number(busForm.capacity),
        amenities: busForm.amenities
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      });

      setMessage("Bus added successfully!");

      setBusForm({
        busNumber: "",
        operator: "",
        busType: "Non-AC",
        capacity: "",
        amenities: ""
      });

      await loadData(false);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to add bus."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddRoute = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!routeForm.bus) {
      setError(
        "Please add a bus before creating a route."
      );
      return;
    }

    if (routeForm.operatingDays.length === 0) {
      setError("Select at least one operating day.");
      return;
    }

    try {
      setSaving(true);

      await api.post("/routes", {
        ...routeForm,
        distance: Number(routeForm.distance),
        duration: Number(routeForm.duration),
        fare: Number(routeForm.fare),
        stops: routeForm.stops
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      });

      setMessage("Route added successfully!");

      setRouteForm((previous) => ({
        ...previous,
        source: "",
        destination: "",
        stops: "",
        distance: "",
        duration: "",
        fare: "",
        departureTime: "",
        arrivalTime: ""
      }));

      await loadData(false);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to add route."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBus = async (id) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this bus?"
      )
    ) return;

    setMessage("");
    setError("");

    try {
      await api.delete(`/buses/${id}`);

      setMessage("Bus deleted successfully.");
      await loadData(false);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete bus."
      );
    }
  };

  const handleDeleteRoute = async (id) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this route?"
      )
    ) return;

    setMessage("");
    setError("");

    try {
      await api.delete(`/routes/${id}`);

      setMessage("Route deleted successfully.");
      await loadData(false);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete route."
      );
    }
  };

  const handleDriverSelect = (busId, driverId) => {
    setSelectedDrivers((previous) => ({
      ...previous,
      [busId]: driverId
    }));
  };

  const handleAssignDriver = async (busId) => {
    const driverId = selectedDrivers[busId];

    if (!driverId) {
      setError("Please select a driver first.");
      setMessage("");
      return;
    }

    setMessage("");
    setError("");

    try {
      setSaving(true);

      const response = await api.put(
        `/drivers/assign/${busId}`,
        { driverId }
      );

      setMessage(
        response.data.message ||
        "Driver assigned successfully."
      );

      setSelectedDrivers((previous) => ({
        ...previous,
        [busId]: ""
      }));

      await loadData(false);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to assign driver."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveDriver = async (busId) => {
    if (
      !window.confirm(
        "Are you sure you want to remove this driver?"
      )
    ) return;

    setMessage("");
    setError("");

    try {
      setSaving(true);

      const response = await api.delete(
        `/drivers/assign/${busId}`
      );

      setMessage(
        response.data.message ||
        "Driver assignment removed successfully."
      );

      await loadData(false);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to remove driver."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("busbuddy-token");
    sessionStorage.removeItem("busbuddy-user");
    navigate("/login");
  };

  if (loading) {
    return (
      <div className="admin-loading">
        <RefreshCw
          className="admin-spinner"
          size={30}
        />
        <p>Loading admin dashboard...</p>
      </div>
    );
  }

  return (
    <div className="admin-layout">

      <aside
        className={`admin-sidebar ${
          menuOpen ? "admin-sidebar-open" : ""
        }`}
      >
        <div className="admin-brand">
          <div className="admin-brand-icon">
            <BusFront size={23} />
          </div>

          <span>
            BusBuddy <strong>AI</strong>
          </span>

          <button
            className="admin-close-menu"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <p className="admin-menu-label">
          ADMINISTRATION
        </p>

        <a
          href="#admin-overview"
          className="admin-nav-link"
          onClick={() => setMenuOpen(false)}
        >
          <LayoutDashboard size={19} />
          Dashboard
        </a>

        <a
          href="#manage-buses"
          className="admin-nav-link"
          onClick={() => setMenuOpen(false)}
        >
          <BusFront size={19} />
          Manage Buses
        </a>

        <a
          href="#manage-drivers"
          className="admin-nav-link"
          onClick={() => setMenuOpen(false)}
        >
          <Users size={19} />
          Manage Drivers
        </a>

        <a
          href="#manage-routes"
          className="admin-nav-link"
          onClick={() => setMenuOpen(false)}
        >
          <Route size={19} />
          Manage Routes
        </a>

        <div className="admin-sidebar-bottom">
          <span className="admin-role-label">
            Administrator
          </span>

          <button
            className="admin-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <main className="admin-main">

        <header
          className="admin-header"
          id="admin-overview"
        >
          <div className="admin-header-title">

            <button
              className="admin-mobile-menu"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>

            <div>
              <h1>Admin Dashboard</h1>
              <p>
                Manage buses, drivers and routes for BusBuddy AI.
              </p>
            </div>
          </div>

          <button
            className="admin-refresh"
            onClick={() => loadData()}
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </header>

        {message && (
          <div className="admin-message success-message">
            <CheckCircle size={18} />
            {message}
          </div>
        )}

        {error && (
          <div className="admin-message error-message">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        <section className="admin-stats">

          <div className="admin-stat-card">
            <div className="admin-stat-icon bus-stat-icon">
              <BusFront size={23} />
            </div>
            <div>
              <span>Total Buses</span>
              <strong>{buses.length}</strong>
            </div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon route-stat-icon">
              <Route size={23} />
            </div>
            <div>
              <span>Total Routes</span>
              <strong>{routes.length}</strong>
            </div>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon active-stat-icon">
              <CheckCircle size={23} />
            </div>
            <div>
              <span>Active Buses</span>
              <strong>
                {
                  buses.filter(
                    (bus) => bus.status === "active"
                  ).length
                }
              </strong>
            </div>
          </div>

        </section>

        {/* ADD BUS */}

        <section
          className="admin-panel"
          id="manage-buses"
        >
          <div className="admin-panel-heading">
            <div>
              <h2>
                <Plus size={20} />
                Add New Bus
              </h2>
              <p>
                Register a bus in the BusBuddy AI database.
              </p>
            </div>
          </div>

          <form
            className="admin-form"
            onSubmit={handleAddBus}
          >
            <div className="admin-form-grid">

              <label>
                Bus Number *
                <input
                  name="busNumber"
                  value={busForm.busNumber}
                  onChange={handleBusChange}
                  placeholder="Example: TN38AB1234"
                  required
                />
              </label>

              <label>
                Bus Operator *
                <input
                  name="operator"
                  value={busForm.operator}
                  onChange={handleBusChange}
                  placeholder="Enter operator name"
                  required
                />
              </label>

              <label>
                Bus Type
                <select
                  name="busType"
                  value={busForm.busType}
                  onChange={handleBusChange}
                >
                  <option value="Non-AC">Non-AC</option>
                  <option value="AC">AC</option>
                  <option value="Sleeper">Sleeper</option>
                  <option value="Seater">Seater</option>
                  <option value="AC Sleeper">AC Sleeper</option>
                </select>
              </label>

              <label>
                Seat Capacity *
                <input
                  type="number"
                  name="capacity"
                  value={busForm.capacity}
                  onChange={handleBusChange}
                  placeholder="Example: 45"
                  min="1"
                  max="100"
                  required
                />
              </label>

              <label className="admin-full-width">
                Amenities
                <input
                  name="amenities"
                  value={busForm.amenities}
                  onChange={handleBusChange}
                  placeholder="WiFi, Charging Point, GPS (comma separated)"
                />
              </label>

            </div>

            <button
              className="admin-submit-button"
              disabled={saving}
            >
              <Plus size={18} />
              {saving ? "Saving..." : "Add Bus"}
            </button>
          </form>
        </section>

        {/* REGISTERED BUSES */}

        <section className="admin-panel">

          <div className="admin-panel-heading">
            <div>
              <h2>
                <BusFront size={20} />
                Registered Buses
              </h2>
              <p>All buses stored in your database.</p>
            </div>

            <span className="admin-count">
              {buses.length} buses
            </span>
          </div>

          {buses.length === 0 ? (
            <div className="admin-empty">
              No buses have been added yet.
            </div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Bus Number</th>
                    <th>Operator</th>
                    <th>Type</th>
                    <th>Capacity</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {buses.map((bus) => (
                    <tr key={bus._id}>
                      <td>
                        <strong>{bus.busNumber}</strong>
                      </td>
                      <td>{bus.operator}</td>
                      <td>{bus.busType}</td>
                      <td>{bus.capacity}</td>
                      <td>
                        <span
                          className={`admin-status ${bus.status}`}
                        >
                          {bus.status}
                        </span>
                      </td>
                      <td>
                        <button
                          className="admin-delete-button"
                          onClick={() =>
                            handleDeleteBus(bus._id)
                          }
                          aria-label={`Delete ${bus.busNumber}`}
                        >
                          <Trash2 size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </section>

        {/* DRIVER MANAGEMENT */}

        <section
          className="admin-panel"
          id="manage-drivers"
        >
          <div className="admin-panel-heading">
            <div>
              <h2>
                <Users size={20} />
                Driver Management
              </h2>
              <p>
                Assign registered drivers to your buses.
              </p>
            </div>

            <span className="admin-count">
              {drivers.length} drivers
            </span>
          </div>

          {drivers.length === 0 ? (
            <div className="admin-empty">
              No driver accounts found. Register a user
              with the driver role first.
            </div>
          ) : buses.length === 0 ? (
            <div className="admin-empty">
              Add a bus before assigning a driver.
            </div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">

                <thead>
                  <tr>
                    <th>Bus Number</th>
                    <th>Operator</th>
                    <th>Assigned Driver</th>
                    <th>Driver Selection</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {buses.map((bus) => {
                    const currentDriverId =
                      bus.assignedDriver &&
                      typeof bus.assignedDriver === "object"
                        ? bus.assignedDriver._id
                        : "";

                    return (
                      <tr key={bus._id}>

                        <td>
                          <strong>{bus.busNumber}</strong>
                        </td>

                        <td>{bus.operator}</td>

                        <td>
                          {bus.assignedDriver &&
                          typeof bus.assignedDriver === "object" ? (
                            <div>
                              <strong>
                                {bus.assignedDriver.name}
                              </strong>
                              <br />
                              <small>
                                {bus.assignedDriver.email}
                              </small>
                            </div>
                          ) : (
                            <span className="admin-status inactive">
                              Not Assigned
                            </span>
                          )}
                        </td>

                        <td>
                          <select
                            className="admin-driver-select"
                            value={selectedDrivers[bus._id] || ""}
                            onChange={(e) =>
                              handleDriverSelect(
                                bus._id,
                                e.target.value
                              )
                            }
                          >
                            <option value="">
                              Select Driver
                            </option>

                            {drivers.map((driver) => {
                              const assignedElsewhere =
                                driver.assignedBus &&
                                driver.assignedBus !== bus.busNumber;

                              return (
                                <option
                                  key={driver._id}
                                  value={driver._id}
                                  disabled={assignedElsewhere}
                                >
                                  {driver.name}
                                  {driver.assignedBus
                                    ? ` — ${driver.assignedBus}`
                                    : " — Available"}
                                </option>
                              );
                            })}
                          </select>
                        </td>

                        <td>
                          <div className="admin-driver-actions">

                            <button
                              type="button"
                              className="admin-submit-button"
                              disabled={
                                saving ||
                                !selectedDrivers[bus._id]
                              }
                              onClick={() =>
                                handleAssignDriver(bus._id)
                              }
                            >
                              <UserCheck size={16} />
                              Assign
                            </button>

                            {currentDriverId && (
                              <button
                                type="button"
                                className="admin-delete-button"
                                disabled={saving}
                                title="Remove driver"
                                onClick={() =>
                                  handleRemoveDriver(bus._id)
                                }
                              >
                                <UserX size={17} />
                              </button>
                            )}

                          </div>
                        </td>

                      </tr>
                    );
                  })}
                </tbody>

              </table>
            </div>
          )}

        </section>

        {/* ADD ROUTE */}

        <section
          className="admin-panel"
          id="manage-routes"
        >
          <div className="admin-panel-heading">
            <div>
              <h2>
                <Plus size={20} />
                Add New Route
              </h2>
              <p>
                Connect a bus with its journey details.
              </p>
            </div>
          </div>

          {buses.length === 0 ? (
            <div className="admin-empty">
              Add a bus first before creating a route.
            </div>
          ) : (
            <form
              className="admin-form"
              onSubmit={handleAddRoute}
            >
              <div className="admin-form-grid">

                <label className="admin-full-width">
                  Select Bus *
                  <select
                    name="bus"
                    value={routeForm.bus}
                    onChange={handleRouteChange}
                    required
                  >
                    <option value="">Choose a bus</option>

                    {buses.map((bus) => (
                      <option
                        key={bus._id}
                        value={bus._id}
                      >
                        {bus.busNumber} — {bus.operator}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Starting Point *
                  <input
                    name="source"
                    value={routeForm.source}
                    onChange={handleRouteChange}
                    placeholder="Coimbatore"
                    required
                  />
                </label>

                <label>
                  Destination *
                  <input
                    name="destination"
                    value={routeForm.destination}
                    onChange={handleRouteChange}
                    placeholder="Chennai"
                    required
                  />
                </label>

                <label>
                  Distance (KM) *
                  <input
                    type="number"
                    name="distance"
                    value={routeForm.distance}
                    onChange={handleRouteChange}
                    min="0"
                    step="0.1"
                    required
                  />
                </label>

                <label>
                  Duration (Minutes) *
                  <input
                    type="number"
                    name="duration"
                    value={routeForm.duration}
                    onChange={handleRouteChange}
                    min="1"
                    required
                  />
                </label>

                <label>
                  Ticket Fare (₹) *
                  <input
                    type="number"
                    name="fare"
                    value={routeForm.fare}
                    onChange={handleRouteChange}
                    min="0"
                    step="0.01"
                    required
                  />
                </label>

                <label>
                  Departure Time *
                  <input
                    type="time"
                    name="departureTime"
                    value={routeForm.departureTime}
                    onChange={handleRouteChange}
                    required
                  />
                </label>

                <label>
                  Arrival Time *
                  <input
                    type="time"
                    name="arrivalTime"
                    value={routeForm.arrivalTime}
                    onChange={handleRouteChange}
                    required
                  />
                </label>

                <label className="admin-full-width">
                  Intermediate Stops
                  <input
                    name="stops"
                    value={routeForm.stops}
                    onChange={handleRouteChange}
                    placeholder="Salem, Vellore (comma separated)"
                  />
                </label>

              </div>

              <div className="admin-days">
                <strong>Operating Days *</strong>

                <div className="admin-day-options">
                  {days.map((day) => (
                    <label key={day}>
                      <input
                        type="checkbox"
                        checked={routeForm.operatingDays.includes(day)}
                        onChange={() => handleDayChange(day)}
                      />
                      {day.slice(0, 3)}
                    </label>
                  ))}
                </div>
              </div>

              <button
                className="admin-submit-button"
                disabled={saving}
              >
                <Plus size={18} />
                {saving ? "Saving..." : "Add Route"}
              </button>
            </form>
          )}

        </section>

        {/* REGISTERED ROUTES */}

        <section className="admin-panel">

          <div className="admin-panel-heading">
            <div>
              <h2>
                <Route size={20} />
                Registered Routes
              </h2>
              <p>
                All routes currently in the database.
              </p>
            </div>

            <span className="admin-count">
              {routes.length} routes
            </span>
          </div>

          {routes.length === 0 ? (
            <div className="admin-empty">
              No routes have been added yet.
            </div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">

                <thead>
                  <tr>
                    <th>Bus</th>
                    <th>Source</th>
                    <th>Destination</th>
                    <th>Fare</th>
                    <th>Departure</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {routes.map((route) => (
                    <tr key={route._id}>
                      <td>
                        {route.bus?.busNumber || "Bus unavailable"}
                      </td>
                      <td>{route.source}</td>
                      <td>{route.destination}</td>
                      <td>₹{route.fare}</td>
                      <td>{route.departureTime}</td>
                      <td>
                        <button
                          className="admin-delete-button"
                          onClick={() =>
                            handleDeleteRoute(route._id)
                          }
                          aria-label="Delete route"
                        >
                          <Trash2 size={17} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>

              </table>
            </div>
          )}

        </section>

        <footer className="admin-footer">
          BusBuddy AI Administration Panel
        </footer>

      </main>
    </div>
  );
}

export default AdminDashboard;