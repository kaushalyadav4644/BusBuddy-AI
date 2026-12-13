
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const http = require("http");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

// ========================================
// DATABASE AND MODELS
// ========================================

const connectDB = require("./config/db");

const User = require("./models/User");
const Bus = require("./models/Bus");
const Route = require("./models/Route");
const Booking = require("./models/Booking");

// ========================================
// API ROUTES
// ========================================

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const busRoutes = require("./routes/busRoutes");
const routeRoutes = require("./routes/routeRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const trackingRoutes = require("./routes/trackingRoutes");
const driverRoutes = require("./routes/driverRoutes");

// ========================================
// INITIALIZE EXPRESS AND HTTP SERVER
// ========================================

const app = express();
const server = http.createServer(app);

const PORT = Number(process.env.PORT) || 5000;

// ========================================
// ALLOWED FRONTEND ORIGINS
// ========================================

const normalizeOrigin = (url) =>
  url.trim().replace(/\/+$/, "");

const allowedOrigins = [
  "http://localhost:5173",
  ...(process.env.CLIENT_URL
    ? process.env.CLIENT_URL
        .split(",")
        .map(normalizeOrigin)
        .filter(Boolean)
    : [])
];

const isAllowedOrigin = (origin) => {
  return !origin || allowedOrigins.includes(normalizeOrigin(origin));
};

const corsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }

    const error = new Error("Origin not allowed by CORS");
    error.status = 403;

    return callback(error);
  },

  credentials: true
};

// ========================================
// SECURITY AND MIDDLEWARE
// ========================================

app.use(helmet());

app.use(cors(corsOptions));

app.use(
  express.json({
    limit: "20kb"
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "20kb"
  })
);

// ========================================
// SOCKET.IO SETUP
// ========================================

const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error("Socket origin not allowed")
      );
    },

    methods: ["GET", "POST"],
    credentials: true
  }
});

app.set("io", io);

// ========================================
// SOCKET.IO AUTHENTICATION
// ========================================

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication required"));
    }

    if (!process.env.JWT_SECRET) {
      return next(
        new Error("Authentication service unavailable")
      );
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ["HS256"]
      }
    );

    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new Error("User account not found"));
    }

    socket.user = user;

    return next();

  } catch (error) {
    console.error(
      "Socket authentication error:",
      error.message
    );

    return next(new Error("Invalid or expired token"));
  }
});

// ========================================
// HELPER: GET TODAY IN UTC
// ========================================

const getTodayUTC = () => {
  const now = new Date();

  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate()
    )
  );
};

// ========================================
// HELPER: CHECK BUS TRACKING PERMISSION
// ========================================

const canTrackBus = async (user, bus) => {

  // Admin can track every active bus
  if (user.role === "admin") {
    return true;
  }

  // Driver can track only their assigned bus
  if (user.role === "driver") {
    return (
      bus.assignedDriver &&
      bus.assignedDriver.toString() === user._id.toString()
    );
  }

  // Find active routes connected to this bus
  const routes = await Route.find({
    bus: bus._id,
    status: "active"
  }).select("_id");

  if (routes.length === 0) {
    return false;
  }

  const routeIds = routes.map((route) => route._id);

  // Passenger must have a confirmed upcoming booking
  const booking = await Booking.findOne({
    user: user._id,

    route: {
      $in: routeIds
    },

    status: "confirmed",

    journeyDate: {
      $gte: getTodayUTC()
    }
  }).select("_id");

  return Boolean(booking);
};

// ========================================
// SOCKET.IO EVENTS
// ========================================

io.on("connection", (socket) => {

  console.log("Socket connected:", socket.id);

  // --------------------------------------
  // JOIN BUS TRACKING ROOM
  // --------------------------------------

  socket.on("bus:join", async (busId) => {
    try {

      // Validate bus ID
      if (
        typeof busId !== "string" ||
        !mongoose.Types.ObjectId.isValid(busId)
      ) {
        socket.emit("tracking:error", {
          message: "Invalid bus ID"
        });

        return;
      }

      // Refresh user from database before permission check
      const currentUser = await User.findById(socket.user._id);

      if (!currentUser) {
        socket.emit("tracking:error", {
          message: "User account not found"
        });

        socket.disconnect(true);
        return;
      }

      socket.user = currentUser;

      // Find active bus
      const bus = await Bus.findById(busId).select(
        "_id status assignedDriver"
      );

      if (!bus || bus.status !== "active") {
        socket.emit("tracking:error", {
          message: "Active bus not found"
        });

        return;
      }

      // Check tracking permission
      const hasPermission = await canTrackBus(
        socket.user,
        bus
      );

      if (!hasPermission) {
        socket.emit("tracking:error", {
          message: "You are not authorised to track this bus"
        });

        return;
      }

      // Join tracking room
      const roomName = `bus:${bus._id.toString()}`;

      await socket.join(roomName);

      socket.emit("tracking:joined", {
        busId: bus._id.toString(),
        message: "Successfully connected to bus tracking"
      });

      console.log(
        `${socket.user.name} joined tracking for bus ${busId}`
      );

    } catch (error) {
      console.error("Socket join error:", error);

      socket.emit("tracking:error", {
        message: "Unable to join bus tracking"
      });
    }
  });

  // --------------------------------------
  // LEAVE BUS TRACKING ROOM
  // --------------------------------------

  socket.on("bus:leave", (busId) => {

    if (
      typeof busId === "string" &&
      mongoose.Types.ObjectId.isValid(busId)
    ) {
      socket.leave(`bus:${busId}`);
    }

  });

  // --------------------------------------
  // DISCONNECT
  // --------------------------------------

  socket.on("disconnect", (reason) => {

    console.log(
      `Socket disconnected: ${socket.id} (${reason})`
    );

  });

});

// ========================================
// WELCOME ROUTE
// ========================================

app.get("/", (req, res) => {

  res.status(200).json({
    success: true,
    message: "Welcome to BusBuddy AI!"
  });

});

// ========================================
// HEALTH CHECK
// ========================================

app.get("/api/health", (req, res) => {

  res.status(200).json({
    success: true,

    status: "Backend is running",

    database:
      mongoose.connection.readyState === 1
        ? "Connected"
        : "Disconnected",

    socketIO: "Enabled",

    project: "BusBuddy AI"
  });

});

// ========================================
// API ROUTES
// ========================================

app.use("/api/auth", authRoutes);

app.use("/api/users", userRoutes);

app.use("/api/buses", busRoutes);

app.use("/api/routes", routeRoutes);

app.use("/api/bookings", bookingRoutes);

app.use("/api/tracking", trackingRoutes);

app.use("/api/drivers", driverRoutes);

// ========================================
// 404 HANDLER
// ========================================

app.use((req, res) => {

  res.status(404).json({
    success: false,
    message: "API endpoint not found"
  });

});

// ========================================
// GLOBAL ERROR HANDLER
// ========================================

app.use((error, req, res, next) => {

  console.error("Server error:", error);

  if (res.headersSent) {
    return next(error);
  }

  const statusCode = error.status || 500;

  const isProduction =
    process.env.NODE_ENV === "production";

  return res.status(statusCode).json({
    success: false,

    message: isProduction
      ? "Something went wrong. Please try again later."
      : error.message || "Internal Server Error"
  });

});

// ========================================
// START SERVER
// ========================================

const startServer = async () => {

  try {

    // Check JWT secret
    if (!process.env.JWT_SECRET) {
      throw new Error(
        "JWT_SECRET is missing from .env file"
      );
    }

    // Check database connection
    await connectDB();

    // Start HTTP server
    server.listen(PORT, () => {

      console.log("--------------------------------");
      console.log("BusBuddy AI Backend Started!");

      console.log(`Server: http://localhost:${PORT}`);

      console.log(
        `Health: http://localhost:${PORT}/api/health`
      );

      console.log("MongoDB: Connected");
      console.log("Socket.IO: Enabled");

      console.log("Authentication API: /api/auth");
      console.log("User API: /api/users");
      console.log("Bus API: /api/buses");
      console.log("Route API: /api/routes");
      console.log("Booking API: /api/bookings");
      console.log("Tracking API: /api/tracking");
      console.log("Driver API: /api/drivers");

      console.log("Secure GPS Authorisation: Enabled");

      console.log("--------------------------------");

    });

  } catch (error) {

    console.error(
      "Failed to start server:",
      error.message
    );

    process.exit(1);

  }

};

// Start application
startServer();
