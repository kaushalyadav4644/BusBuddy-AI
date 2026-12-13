
const Booking = require("../models/Booking");
const Bus = require("../models/Bus");
const Route = require("../models/Route");

// ==========================================
// HELPER: GET TODAY'S DATE IN INDIA
// ==========================================

const getIndiaToday = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

// ==========================================
// DRIVER BOARDING MANIFEST
// ==========================================

const getDriverManifest = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "driver") {
      return res.status(403).json({
        success: false,
        message: "Only drivers can access the boarding dashboard.",
      });
    }

    // Get today's date in India
    const today = getIndiaToday();

    // Journey dates are stored at UTC midnight
    const journeyDate = new Date(`${today}T00:00:00.000Z`);

    // Find active buses assigned to this driver
    const buses = await Bus.find({
      assignedDriver: req.user._id,
      status: "active",
    }).select("_id busNumber operator busType capacity");

    if (buses.length === 0) {
      return res.status(200).json({
        success: true,
        journeyDate: today,
        message: "No active buses are assigned to you.",
        summary: {
          totalBookings: 0,
          totalSeats: 0,
          boardedBookings: 0,
          boardedSeats: 0,
          pendingBookings: 0,
          pendingSeats: 0,
        },
        bookings: [],
      });
    }

    const busIds = buses.map((bus) => bus._id);

    // Find only active routes belonging to assigned buses
    const routes = await Route.find({
      bus: { $in: busIds },
      status: "active",
    }).select(
      "_id source destination departureTime arrivalTime bus"
    );

    const routeIds = routes.map((route) => route._id);

    if (routeIds.length === 0) {
      return res.status(200).json({
        success: true,
        journeyDate: today,
        message: "No active routes are available for your assigned buses.",
        summary: {
          totalBookings: 0,
          totalSeats: 0,
          boardedBookings: 0,
          boardedSeats: 0,
          pendingBookings: 0,
          pendingSeats: 0,
        },
        bookings: [],
      });
    }

    // Find today's confirmed bookings
    const bookings = await Booking.find({
      route: { $in: routeIds },
      journeyDate,
      status: "confirmed",
    })
      .populate("user", "name email")
      .populate({
        path: "route",
        select: "source destination departureTime arrivalTime bus",
        populate: {
          path: "bus",
          select: "busNumber operator busType capacity",
        },
      })
      .sort({ createdAt: 1 });

    // ==========================================
    // CALCULATE BOARDING STATISTICS
    // ==========================================

    const totalBookings = bookings.length;

    const totalSeats = bookings.reduce(
      (total, booking) => total + booking.seats,
      0
    );

    const boardedBookings = bookings.filter(
      (booking) => booking.checkedInAt
    );

    const boardedSeats = boardedBookings.reduce(
      (total, booking) => total + booking.seats,
      0
    );

    const pendingBookings =
      totalBookings - boardedBookings.length;

    const pendingSeats = totalSeats - boardedSeats;

    // ==========================================
    // FORMAT PASSENGER BOOKING DATA
    // ==========================================

    const formattedBookings = bookings.map((booking) => ({
      _id: booking._id,

      bookingReference: booking.bookingReference,

      passenger: {
        name: booking.user?.name || "Unknown Passenger",
        email: booking.user?.email || "",
      },

      bus: {
        busNumber: booking.route?.bus?.busNumber || "N/A",
        operator: booking.route?.bus?.operator || "N/A",
        busType: booking.route?.bus?.busType || "N/A",
      },

      route: {
        source: booking.route?.source || "",
        destination: booking.route?.destination || "",
        departureTime: booking.route?.departureTime || "",
        arrivalTime: booking.route?.arrivalTime || "",
      },

      seats: booking.seats,
      seatNumbers: booking.seatNumbers,
      totalFare: booking.totalFare,

      boardingStatus: booking.checkedInAt
        ? "boarded"
        : "pending",

      checkedInAt: booking.checkedInAt || null,
    }));

    // ==========================================
    // SEND RESPONSE
    // ==========================================

    return res.status(200).json({
      success: true,
      journeyDate: today,

      summary: {
        totalBookings,
        totalSeats,
        boardedBookings: boardedBookings.length,
        boardedSeats,
        pendingBookings,
        pendingSeats,
      },

      bookings: formattedBookings,
    });

  } catch (error) {
    console.error("Driver manifest error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load the driver boarding dashboard.",
    });
  }
};

// ==========================================
// EXPORT CONTROLLER
// ==========================================

module.exports = {
  getDriverManifest,
};
