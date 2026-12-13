
const mongoose = require("mongoose");

const Bus = require("../models/Bus");
const Route = require("../models/Route");
const Booking = require("../models/Booking");
const Tracking = require("../models/Tracking");
const TrackingHistory = require("../models/TrackingHistory");

// ==========================================
// GPS STATUS CONFIGURATION
// ==========================================

const GPS_LIVE_THRESHOLD = 60;
const GPS_DELAYED_THRESHOLD = 180;
const MAX_FUTURE_TIMESTAMP_MS = 30 * 1000;

// ==========================================
// HELPER: GET TODAY'S DATE IN INDIA
// ==========================================

const getTodayIndiaRange = () => {
  const now = new Date();

  const indiaDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);

  const start = new Date(`${indiaDate}T00:00:00+05:30`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  return { start, end };
};

// ==========================================
// HELPER: GET GPS CONNECTION STATUS
// ==========================================

const getGPSStatus = (recordedAt) => {
  if (!recordedAt) {
    return {
      status: "no_signal",
      statusLabel: "No Signal",
      ageSeconds: null
    };
  }

  const timestamp = new Date(recordedAt).getTime();
  const now = Date.now();

  if (
    !Number.isFinite(timestamp) ||
    timestamp > now + MAX_FUTURE_TIMESTAMP_MS
  ) {
    return {
      status: "no_signal",
      statusLabel: "Invalid GPS Timestamp",
      ageSeconds: null
    };
  }

  const ageSeconds = Math.max(
    0,
    Math.floor((now - timestamp) / 1000)
  );

  if (ageSeconds <= GPS_LIVE_THRESHOLD) {
    return {
      status: "live",
      statusLabel: "Live",
      ageSeconds
    };
  }

  if (ageSeconds <= GPS_DELAYED_THRESHOLD) {
    return {
      status: "delayed",
      statusLabel: "Delayed",
      ageSeconds
    };
  }

  return {
    status: "offline",
    statusLabel: "Offline",
    ageSeconds
  };
};

// ==========================================
// HELPER: CHECK GPS VIEW PERMISSION
// ==========================================

const canViewBusLocation = async (user, bus) => {
  if (!user || !bus) {
    return false;
  }

  if (user.role === "admin") {
    return true;
  }

  if (user.role === "driver") {
    return Boolean(
      bus.assignedDriver &&
      bus.assignedDriver.toString() === user._id.toString()
    );
  }

  if (user.role !== "user") {
    return false;
  }

  const routes = await Route.find({
    bus: bus._id,
    status: "active"
  }).select("_id");

  if (!routes.length) {
    return false;
  }

  const routeIds = routes.map((route) => route._id);
  const { start } = getTodayIndiaRange();

  // Allow confirmed bookings for today or future dates.
  const booking = await Booking.findOne({
    user: user._id,
    route: { $in: routeIds },
    status: "confirmed",
    journeyDate: { $gte: start }
  }).select("_id");

  return Boolean(booking);
};

// ==========================================
// HELPER: VALIDATE GPS DATA
// ==========================================

const validateGPSData = ({
  latitude,
  longitude,
  speed,
  heading,
  accuracy
}) => {
  if (
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    return "Valid latitude is required.";
  }

  if (
    typeof longitude !== "number" ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return "Valid longitude is required.";
  }

  if (
    typeof speed !== "number" ||
    !Number.isFinite(speed) ||
    speed < 0 ||
    speed > 300
  ) {
    return "Invalid speed value.";
  }

  if (
    typeof heading !== "number" ||
    !Number.isFinite(heading) ||
    heading < 0 ||
    heading > 360
  ) {
    return "Invalid heading value.";
  }

  if (
    accuracy !== null &&
    (
      typeof accuracy !== "number" ||
      !Number.isFinite(accuracy) ||
      accuracy < 0 ||
      accuracy > 10000
    )
  ) {
    return "Invalid GPS accuracy.";
  }

  return null;
};

// ==========================================
// HELPER: SAVE GPS HISTORY WITH RETRIES
// ==========================================

const saveHistoryWithRetry = async (historyData) => {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await TrackingHistory.create(historyData);

      return {
        saved: true,
        attempts: attempt
      };
    } catch (error) {
      console.error(
        `GPS history save attempt ${attempt} failed:`,
        error.message
      );

      if (
        error.name === "ValidationError" ||
        error.name === "CastError"
      ) {
        break;
      }

      if (attempt < maxAttempts) {
        await new Promise((resolve) => {
          setTimeout(resolve, attempt * 500);
        });
      }
    }
  }

  return {
    saved: false,
    attempts: maxAttempts
  };
};

// ==========================================
// 1. UPDATE BUS GPS LOCATION
// ==========================================

const updateLocation = async (req, res) => {
  try {
    const { busId } = req.params;

    const {
      latitude,
      longitude,
      speed = 0,
      heading = 0,
      accuracy = null
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(busId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus ID."
      });
    }

    const validationError = validateGPSData({
      latitude,
      longitude,
      speed,
      heading,
      accuracy
    });

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const bus = await Bus.findById(busId);

    if (!bus || bus.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active bus not found."
      });
    }

    const isAdmin = req.user.role === "admin";

    const isAssignedDriver =
      bus.assignedDriver &&
      bus.assignedDriver.toString() === req.user._id.toString();

    if (!isAdmin && !isAssignedDriver) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this bus."
      });
    }

    const recordedAt = new Date();

    // Save current GPS location.

    const location = await Tracking.findOneAndUpdate(
      { bus: bus._id },
      {
        $set: {
          latitude,
          longitude,
          speed,
          heading,
          accuracy,
          driver: req.user._id,
          recordedAt
        }
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    // Save GPS history.

    const historyResult = await saveHistoryWithRetry({
      bus: bus._id,
      latitude,
      longitude,
      speed,
      heading,
      accuracy,
      driver: req.user._id,
      recordedAt
    });

    const gpsStatus = getGPSStatus(location.recordedAt);

    const payload = {
      busId: bus._id.toString(),
      latitude: location.latitude,
      longitude: location.longitude,
      speed: location.speed,
      heading: location.heading,
      accuracy: location.accuracy,
      recordedAt: location.recordedAt,
      status: gpsStatus.status,
      statusLabel: gpsStatus.statusLabel,
      ageSeconds: gpsStatus.ageSeconds
    };

    // Send Socket.IO update.

    const io = req.app.get("io");

    if (io) {
      io.to(`bus:${bus._id}`).emit("bus:location", payload);
    }

    return res.status(200).json({
      success: true,
      message: "GPS location updated successfully.",
      gpsStatus: gpsStatus.status,
      gpsStatusLabel: gpsStatus.statusLabel,
      historySaved: historyResult.saved,
      historyAttempts: historyResult.attempts,
      historyMessage: historyResult.saved
        ? "GPS history saved successfully."
        : "GPS history could not be saved after retry attempts.",
      location: payload
    });

  } catch (error) {
    console.error("GPS update error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update GPS location."
    });
  }
};

// ==========================================
// 2. GET CURRENT BUS LOCATION
// ==========================================

const getCurrentLocation = async (req, res) => {
  try {
    const { busId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(busId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus ID."
      });
    }

    const bus = await Bus.findById(busId).select(
      "busNumber operator busType status assignedDriver"
    );

    if (!bus || bus.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active bus not found."
      });
    }

    const hasPermission = await canViewBusLocation(
      req.user,
      bus
    );

    if (!hasPermission) {
      return res.status(403).json({
        success: false,
        message: "You are not authorised to view this bus location."
      });
    }

    const location = await Tracking.findOne({
      bus: busId
    }).populate("driver", "name");

    if (!location) {
      return res.status(200).json({
        success: true,
        status: "no_signal",
        statusLabel: "No Signal",
        message: "No GPS location has ever been received.",
        bus: {
          _id: bus._id,
          busNumber: bus.busNumber,
          operator: bus.operator,
          busType: bus.busType
        },
        location: null
      });
    }

    const gpsStatus = getGPSStatus(location.recordedAt);

    const statusMessages = {
      live: "Bus GPS connection is live.",
      delayed: "GPS signal is delayed. The last update is older than 60 seconds.",
      offline: "Bus GPS connection is offline. No recent update has been received.",
      no_signal: "No valid GPS signal has been received."
    };

    return res.status(200).json({
      success: true,
      status: gpsStatus.status,
      statusLabel: gpsStatus.statusLabel,
      message: statusMessages[gpsStatus.status],
      bus: {
        _id: bus._id,
        busNumber: bus.busNumber,
        operator: bus.operator,
        busType: bus.busType
      },
      location: {
        latitude: location.latitude,
        longitude: location.longitude,
        speed: location.speed,
        heading: location.heading,
        accuracy: location.accuracy,
        recordedAt: location.recordedAt,
        ageSeconds: gpsStatus.ageSeconds,
        driverName: location.driver?.name || null
      }
    });

  } catch (error) {
    console.error("Get GPS error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve bus location."
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  updateLocation,
  getCurrentLocation
};
