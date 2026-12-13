
const mongoose = require("mongoose");

const Bus = require("../models/Bus");
const Route = require("../models/Route");
const Booking = require("../models/Booking");
const TrackingHistory = require("../models/TrackingHistory");

// ==========================================
// HELPER: PARSE DATE
// ==========================================

const parseDate = (value) => {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
};

// ==========================================
// HELPER: GET INDIA JOURNEY DAY RANGE
// ==========================================

const getIndiaJourneyRange = (journeyDate) => {
  // Booking dates are stored as UTC calendar dates.
  const date = new Date(journeyDate);

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  const dateString = `${year}-${month}-${day}`;

  const start = new Date(`${dateString}T00:00:00+05:30`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  return { start, end };
};

// ==========================================
// HELPER: CHECK PASSENGER ACCESS
// ==========================================

const getPassengerHistoryRanges = async (
  userId,
  busId,
  fromDate,
  toDate
) => {
  const routes = await Route.find({
    bus: busId
  }).select("_id");

  if (!routes.length) {
    return [];
  }

  const routeIds = routes.map((route) => route._id);

  const bookings = await Booking.find({
    user: userId,
    route: { $in: routeIds },
    status: "confirmed"
  }).select("journeyDate");

  if (!bookings.length) {
    return [];
  }

  const ranges = [];

  for (const booking of bookings) {
    if (!booking.journeyDate) continue;

    const range = getIndiaJourneyRange(booking.journeyDate);

    const start = fromDate
      ? new Date(
          Math.max(range.start.getTime(), fromDate.getTime())
        )
      : range.start;

    const end = toDate
      ? new Date(
          Math.min(range.end.getTime(), toDate.getTime())
        )
      : range.end;

    if (start < end) {
      ranges.push({
        recordedAt: {
          $gte: start,
          $lt: end
        }
      });
    }
  }

  return ranges;
};

// ==========================================
// HELPER: CHECK BUS HISTORY ACCESS
// ==========================================

const canViewBusHistory = async (
  user,
  bus,
  fromDate,
  toDate
) => {
  if (!user || !bus) {
    return {
      allowed: false,
      passengerRanges: []
    };
  }

  if (user.role === "admin") {
    return {
      allowed: true,
      passengerRanges: []
    };
  }

  if (user.role === "driver") {
    const assignedDriver = bus.assignedDriver
      ? bus.assignedDriver.toString()
      : null;

    return {
      allowed: assignedDriver === user._id.toString(),
      passengerRanges: []
    };
  }

  if (user.role !== "user") {
    return {
      allowed: false,
      passengerRanges: []
    };
  }

  const passengerRanges = await getPassengerHistoryRanges(
    user._id,
    bus._id,
    fromDate,
    toDate
  );

  return {
    allowed: passengerRanges.length > 0,
    passengerRanges
  };
};

// ==========================================
// GET BUS GPS HISTORY
// ==========================================

const getBusLocationHistory = async (req, res) => {
  try {
    const { busId } = req.params;

    const {
      from,
      to,
      limit = 500
    } = req.query;

    // 1. Validate Bus ID

    if (!mongoose.Types.ObjectId.isValid(busId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus ID."
      });
    }

    // 2. Validate Limit

    const resultLimit = Number(limit);

    if (
      !Number.isInteger(resultLimit) ||
      resultLimit < 1 ||
      resultLimit > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Limit must be between 1 and 1000."
      });
    }

    // 3. Validate Date Filters

    const fromDate = from ? parseDate(from) : null;
    const toDate = to ? parseDate(to) : null;

    if (from && !fromDate) {
      return res.status(400).json({
        success: false,
        message: "Invalid from date."
      });
    }

    if (to && !toDate) {
      return res.status(400).json({
        success: false,
        message: "Invalid to date."
      });
    }

    if (
      fromDate &&
      toDate &&
      fromDate.getTime() >= toDate.getTime()
    ) {
      return res.status(400).json({
        success: false,
        message: "The from date must be before the to date."
      });
    }

    // 4. Find Bus
    // Allow historical records for inactive buses.

    const bus = await Bus.findById(busId).select(
      "busNumber operator busType status assignedDriver"
    );

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found."
      });
    }

    // 5. Verify User Permission

    const access = await canViewBusHistory(
      req.user,
      bus,
      fromDate,
      toDate
    );

    if (!access.allowed) {
      return res.status(403).json({
        success: false,
        message: "You are not authorised to view this GPS history."
      });
    }

    // 6. Build GPS History Query

    const query = {
      bus: bus._id
    };

    if (req.user.role === "user") {
      query.$or = access.passengerRanges;
    } else if (fromDate || toDate) {
      query.recordedAt = {};

      if (fromDate) {
        query.recordedAt.$gte = fromDate;
      }

      if (toDate) {
        query.recordedAt.$lte = toDate;
      }
    }

    // 7. Fetch Latest GPS Records

    const latestLocations = await TrackingHistory.find(query)
      .select(
        "latitude longitude speed heading accuracy recordedAt"
      )
      .sort({
        recordedAt: -1,
        _id: -1
      })
      .limit(resultLimit)
      .lean();

    // Chronological order for playback.

    const locations = latestLocations.reverse();

    // 8. Send Response

    return res.status(200).json({
      success: true,
      message: "Bus GPS history retrieved successfully.",

      bus: {
        _id: bus._id,
        busNumber: bus.busNumber,
        operator: bus.operator,
        busType: bus.busType
      },

      count: locations.length,
      limit: resultLimit,

      filters: {
        from: fromDate,
        to: toDate
      },

      locations
    });

  } catch (error) {
    console.error("GPS history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve GPS history."
    });
  }
};

// ==========================================
// EXPORT CONTROLLER
// ==========================================

module.exports = {
  getBusLocationHistory
};
