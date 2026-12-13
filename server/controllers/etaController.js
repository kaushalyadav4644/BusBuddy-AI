
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Tracking = require("../models/Tracking");

const GPS_LIVE_THRESHOLD = 60;
const GPS_DELAYED_THRESHOLD = 180;
const MAX_GPS_ACCURACY_METERS = 100;
const MAX_FUTURE_TIMESTAMP_MS = 30 * 1000;

// ==========================================
// GET GPS STATUS
// ==========================================

const getGPSStatus = (recordedAt) => {
  if (!recordedAt) {
    return { status: "no_signal", ageSeconds: null };
  }

  const timestamp = new Date(recordedAt).getTime();
  const now = Date.now();

  if (
    !Number.isFinite(timestamp) ||
    timestamp > now + MAX_FUTURE_TIMESTAMP_MS
  ) {
    return { status: "no_signal", ageSeconds: null };
  }

  const ageSeconds = Math.max(
    0,
    Math.floor((now - timestamp) / 1000)
  );

  if (ageSeconds <= GPS_LIVE_THRESHOLD) {
    return { status: "live", ageSeconds };
  }

  if (ageSeconds <= GPS_DELAYED_THRESHOLD) {
    return { status: "delayed", ageSeconds };
  }

  return { status: "offline", ageSeconds };
};

// ==========================================
// GET SCHEDULED JOURNEY TIMES
// ==========================================

const getJourneyTimes = (
  journeyDate,
  departureTime,
  duration
) => {
  if (!journeyDate || !departureTime) {
    return null;
  }

  const date = new Date(journeyDate);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(
    String(departureTime).trim()
  );

  const durationMinutes = Number(duration);

  if (
    !match ||
    !Number.isFinite(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return null;
  }

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  const dateString = `${year}-${month}-${day}`;

  const departureAt = new Date(
    `${dateString}T${match[1]}:${match[2]}:00+05:30`
  );

  if (Number.isNaN(departureAt.getTime())) {
    return null;
  }

  const arrivalAt = new Date(
    departureAt.getTime() + durationMinutes * 60 * 1000
  );

  return {
    departureAt,
    arrivalAt,
    durationMinutes
  };
};

// ==========================================
// BUILD ETA RESPONSE
// ==========================================

const buildETAResponse = ({
  booking,
  route,
  bus,
  gps,
  location
}) => {
  const now = new Date();

  const journey = getJourneyTimes(
    booking.journeyDate,
    route.departureTime,
    route.duration
  );

  if (!journey) {
    return {
      success: false,
      statusCode: 422,
      message: "The journey date or route schedule is invalid."
    };
  }

  const {
    departureAt,
    arrivalAt,
    durationMinutes
  } = journey;

  // Validate GPS accuracy before using GPS metadata.

  const accuracy = location?.accuracy;

  const accuracyIsValid =
    accuracy == null ||
    (
      Number.isFinite(Number(accuracy)) &&
      Number(accuracy) >= 0 &&
      Number(accuracy) <= MAX_GPS_ACCURACY_METERS
    );

  const gpsIsUsable =
    Boolean(location) &&
    gps.status === "live" &&
    accuracyIsValid;

  const speed = Number(location?.speed);

  const gpsDetails = {
    status: gps.status,
    ageSeconds: gps.ageSeconds,
    recordedAt: location?.recordedAt || null,
    accuracy: location?.accuracy ?? null,
    speedKmh:
      gpsIsUsable &&
      Number.isFinite(speed) &&
      speed >= 0
        ? speed
        : null
  };

  const busDetails = {
    id: bus._id,
    busNumber: bus.busNumber
  };

  const routeDetails = {
    source: route.source,
    destination: route.destination,
    durationMinutes
  };

  const schedule = {
    departureAt,
    arrivalAt
  };

  // Bus has not reached scheduled departure time.

  if (now < departureAt) {
    return {
      success: true,
      status: "not_started",
      message: "The bus has not reached its scheduled departure time.",
      eta: {
        estimatedArrivalAt: null,
        remainingMinutes: null,
        method: "scheduled",
        confidence: "low"
      },
      schedule: {
        ...schedule,
        minutesUntilDeparture: Math.ceil(
          (departureAt.getTime() - now.getTime()) / 60000
        )
      },
      gps: gpsDetails,
      bus: busDetails,
      route: routeDetails
    };
  }

  // Scheduled arrival time has passed.

  if (now >= arrivalAt) {
    return {
      success: true,
      status: "schedule_elapsed",
      message: "The scheduled arrival time has passed. A reliable live arrival estimate is unavailable.",
      eta: {
        estimatedArrivalAt: null,
        remainingMinutes: null,
        method: "unavailable",
        confidence: "low"
      },
      schedule,
      gps: gpsDetails,
      bus: busDetails,
      route: routeDetails
    };
  }

  // Journey is within its scheduled travel window.

  const remainingMinutes = Math.max(
    1,
    Math.ceil((arrivalAt.getTime() - now.getTime()) / 60000)
  );

  return {
    success: true,
    status: gpsIsUsable ? "scheduled" : "gps_unavailable",
    message: gpsIsUsable
      ? "Live GPS is available. The arrival estimate uses the scheduled route duration."
      : "Live GPS is unavailable or unreliable. The arrival estimate uses the scheduled route duration.",
    eta: {
      estimatedArrivalAt: arrivalAt,
      remainingMinutes,
      method: "scheduled",
      confidence: "low"
    },
    schedule,
    gps: gpsDetails,
    bus: busDetails,
    route: routeDetails
  };
};

// ==========================================
// GET ETA FOR A CONFIRMED BOOKING
// GET /api/tracking/booking/:bookingId/eta
// ==========================================

const getBookingETA = async (req, res) => {
  try {
    const { bookingId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID."
      });
    }

    if (
      !req.user ||
      !["user", "admin"].includes(req.user.role)
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorised to view this ETA."
      });
    }

    const bookingQuery = {
      _id: bookingId,
      status: "confirmed"
    };

    if (req.user.role === "user") {
      bookingQuery.user = req.user._id;
    }

    const booking = await Booking.findOne(bookingQuery).populate({
      path: "route",
      populate: {
        path: "bus",
        select: "busNumber operator busType status"
      }
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Confirmed booking not found."
      });
    }

    const route = booking.route;
    const bus = route?.bus;

    if (
      !route ||
      !bus ||
      route.status !== "active" ||
      bus.status !== "active"
    ) {
      return res.status(404).json({
        success: false,
        message: "The booked bus or route is unavailable."
      });
    }

    // Fetch latest GPS record.

    const location = await Tracking.findOne({
      bus: bus._id
    }).lean();

    const gps = getGPSStatus(location?.recordedAt);

    const result = buildETAResponse({
      booking,
      route,
      bus,
      gps,
      location
    });

    if (!result.success) {
      return res.status(result.statusCode).json({
        success: false,
        message: result.message
      });
    }

    return res.status(200).json(result);

  } catch (error) {
    console.error("ETA prediction error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to calculate the estimated arrival time."
    });
  }
};

// ==========================================
// EXPORT CONTROLLER
// ==========================================

module.exports = {
  getBookingETA
};
