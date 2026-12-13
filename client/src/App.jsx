
import { BrowserRouter, Routes, Route } from "react-router-dom";

// Public pages
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";

// User pages
import Dashboard from "./pages/Dashboard";
import SearchRoutes from "./pages/SearchRoutes";
import SeatSelection from "./pages/SeatSelection";
import MyBookings from "./pages/MyBookings";
import LiveTracking from "./pages/LiveTracking";

// Driver pages
import DriverTracking from "./pages/DriverTracking";
import DriverScan from "./pages/DriverScan";
import DriverBoarding from "./pages/DriverBoarding";

// Admin pages
import AdminDashboard from "./pages/AdminDashboard";

// Other pages
import NotFound from "./pages/NotFound";

// Authentication
import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected user pages */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/search-routes"
          element={
            <ProtectedRoute>
              <SearchRoutes />
            </ProtectedRoute>
          }
        />

        <Route
          path="/select-seats/:routeId"
          element={
            <ProtectedRoute>
              <SeatSelection />
            </ProtectedRoute>
          }
        />

        <Route
          path="/my-bookings"
          element={
            <ProtectedRoute>
              <MyBookings />
            </ProtectedRoute>
          }
        />

        {/* Passenger Live Tracking */}
        <Route
          path="/live-tracking"
          element={
            <ProtectedRoute>
              <LiveTracking />
            </ProtectedRoute>
          }
        />

        {/* Driver pages */}
        <Route
          path="/driver-tracking"
          element={
            <ProtectedRoute driverOnly>
              <DriverTracking />
            </ProtectedRoute>
          }
        />

        <Route
          path="/driver-scan"
          element={
            <ProtectedRoute driverOnly>
              <DriverScan />
            </ProtectedRoute>
          }
        />

        <Route
          path="/driver-boarding"
          element={
            <ProtectedRoute driverOnly>
              <DriverBoarding />
            </ProtectedRoute>
          }
        />

        {/* Admin page */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* 404 page */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
