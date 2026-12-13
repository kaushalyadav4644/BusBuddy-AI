
import { Link } from "react-router-dom";

function NotFound() {
  return (
    <main style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 15
    }}>
      <h1>404 — Page Not Found</h1>
      <p>The requested page does not exist.</p>
      <Link to="/" style={{ color: "#2563eb" }}>
        Return to Home
      </Link>
    </main>
  );
}

export default NotFound;
