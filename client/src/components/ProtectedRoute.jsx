
import { Navigate } from "react-router-dom";

function ProtectedRoute({
  children,
  adminOnly = false,
  driverOnly = false,
}) {
  const token = sessionStorage.getItem("busbuddy-token");
  const storedUser = sessionStorage.getItem("busbuddy-user");

  if (!token || !storedUser) {
    return <Navigate to="/login" replace />;
  }

  let user;

  try {
    user = JSON.parse(storedUser);
  } catch {
    sessionStorage.removeItem("busbuddy-token");
    sessionStorage.removeItem("busbuddy-user");

    return <Navigate to="/login" replace />;
  }

  if (adminOnly && user.role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  if (driverOnly && user.role !== "driver") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export default ProtectedRoute;
