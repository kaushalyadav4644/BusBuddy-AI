
const Booking = require("../models/Booking");
const Bus = require("../models/Bus");
const Route = require("../models/Route");

// Get today's date in Indian Standard Time
const getIndiaToday = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = {};

  parts.forEach((part) => {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  });

  return `${values.year}-${values.month}-${values.day}`;
};

// ========================================
// GET DRIVER'S DAILY PASSENGER MANIFEST
// ========================================
const getDriverManifest = async (req, res) => {
  try {
    // Only drivers can access this dashboard
    if (!req.user || req.user.role !== "driver") {
      return res.status(403).json({
        success: false,
        message: "Only drivers can access the boarding dashboard.",
      });
    }

    // Today's journey date
    const today = getIndiaToday();
    const journeyDate = new Date(`${today}T00:00:00.000Z`);

    // Find buses assigned to this driver
    const buses = await Bus.find({
      assignedDriver: req.user._id,
      status: "active",
    }).select("_id busNumber operator busType");

    // No assigned buses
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

    // Find routes belonging to assigned buses
    const routes = await Route.find({
      bus: { $in: busIds },
    }).select(
      "_id source destination departureTime arrivalTime bus"
    );

    const routeIds = routes.map((route) => route._id);

    // Find confirmed bookings for today's journey
    const bookings = await Booking.find({
      route: { $in: routeIds },
      journeyDate,
      status: "confirmed",
    })
      .populate("user", "name email")
      .populate({
        path: "route",
        select: "source destination departureTime arrivalTime",
        populate: {
          path: "bus",
          select: "busNumber operator busType",
        },
      })
      .sort({ createdAt: 1 });

    // Calculate booking statistics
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

    // Send manifest response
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

      bookings: bookings.map((booking) => ({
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
      })),
    });
  } catch (error) {
    console.error("Driver manifest error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load the driver boarding dashboard.",
    });
  }
};

module.exports = {
  getDriverManifest,
};
