
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const QRCode = require("qrcode");

const Booking = require("../models/Booking");
const Route = require("../models/Route");

// ==========================================
// HELPER: VALIDATE AND NORMALIZE JOURNEY DATE
// ==========================================

const normalizeJourneyDate = (dateValue) => {
  if (
    typeof dateValue !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dateValue)
  ) {
    return null;
  }

  const date = new Date(`${dateValue}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateValue
  ) {
    return null;
  }

  return date;
};

// ==========================================
// HELPER: GET TODAY IN UTC
// ==========================================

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

// ==========================================
// HELPER: CHECK OPERATING DAY
// ==========================================

const isRouteOperatingOnDate = (route, journeyDate) => {
  if (
    !Array.isArray(route.operatingDays) ||
    route.operatingDays.length === 0
  ) {
    return true;
  }

  const dayNames = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
  ];

  const day = dayNames[journeyDate.getUTCDay()];

  return route.operatingDays.includes(day);
};

// ==========================================
// HELPER: GET ACTIVE ROUTE AND BUS
// ==========================================

const getActiveRoute = async (routeId) => {
  return Route.findOne({
    _id: routeId,
    status: "active"
  }).populate("bus");
};

// ==========================================
// HELPER: VALIDATE SEAT NUMBERS
// ==========================================

const validateSeatNumbers = (seatNumbers, capacity) => {
  if (!Array.isArray(seatNumbers) || seatNumbers.length === 0) {
    return {
      valid: false,
      message: "Please select your seat numbers."
    };
  }

  if (
    seatNumbers.some(
      (seat) =>
        typeof seat !== "string" ||
        !/^S[1-9]\d*$/.test(seat)
    )
  ) {
    return {
      valid: false,
      message: "Invalid seat number."
    };
  }

  if (new Set(seatNumbers).size !== seatNumbers.length) {
    return {
      valid: false,
      message: "Duplicate seat numbers are not allowed."
    };
  }

  const invalidSeats = seatNumbers.filter((seat) => {
    const seatIndex = Number(seat.substring(1));
    return seatIndex < 1 || seatIndex > capacity;
  });

  if (invalidSeats.length > 0) {
    return {
      valid: false,
      message: "One or more selected seats do not exist."
    };
  }

  return { valid: true };
};

// ==========================================
// 1. CREATE A NEW BOOKING
// ==========================================

const createBooking = async (req, res) => {
  try {
    const {
      routeId,
      seats,
      seatNumbers,
      journeyDate
    } = req.body;

    if (!routeId || seats === undefined || !journeyDate) {
      return res.status(400).json({
        success: false,
        message: "Route ID, seats and journey date are required."
      });
    }

    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Please login before booking."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(routeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid route ID."
      });
    }

    const normalizedDate = normalizeJourneyDate(journeyDate);

    if (!normalizedDate) {
      return res.status(400).json({
        success: false,
        message: "Invalid journey date. Use YYYY-MM-DD format."
      });
    }

    if (normalizedDate < getTodayUTC()) {
      return res.status(400).json({
        success: false,
        message: "You cannot book a journey in the past."
      });
    }

    const seatCount = Number(seats);

    if (
      !Number.isInteger(seatCount) ||
      seatCount < 1 ||
      seatCount > 6
    ) {
      return res.status(400).json({
        success: false,
        message: "You can book between 1 and 6 seats."
      });
    }

    if (
      !Array.isArray(seatNumbers) ||
      seatNumbers.length !== seatCount
    ) {
      return res.status(400).json({
        success: false,
        message: "Selected seat count does not match booking quantity."
      });
    }

    const route = await getActiveRoute(routeId);

    if (!route || !route.bus || route.bus.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active route or bus not found."
      });
    }

    if (!isRouteOperatingOnDate(route, normalizedDate)) {
      return res.status(400).json({
        success: false,
        message: "This bus does not operate on the selected journey date."
      });
    }

    const capacity = Number(route.bus.capacity);

    if (!Number.isInteger(capacity) || capacity < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus seat capacity."
      });
    }

    const seatValidation = validateSeatNumbers(
      seatNumbers,
      capacity
    );

    if (!seatValidation.valid) {
      return res.status(400).json({
        success: false,
        message: seatValidation.message
      });
    }

    // Check whether selected seats are already booked
    const existingBooking = await Booking.findOne({
      route: routeId,
      journeyDate: normalizedDate,
      status: "confirmed",
      seatNumbers: {
        $in: seatNumbers
      }
    });

    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message: "One or more selected seats are already booked for this date."
      });
    }

    // Calculate booking fare on the server
    const fare = Number(route.fare);
    const totalFare = fare * seatCount;

    if (
      !Number.isFinite(fare) ||
      fare < 0 ||
      !Number.isFinite(totalFare)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid route fare."
      });
    }

    const booking = await Booking.create({
      user: req.user._id,
      route: route._id,
      journeyDate: normalizedDate,
      seats: seatCount,
      seatNumbers,
      totalFare,
      status: "confirmed"
    });

    return res.status(201).json({
      success: true,
      message: "Booking created successfully!",
      booking
    });

  } catch (error) {
    console.error("Create booking error:", error);

    // Handle duplicate seat booking
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "One or more selected seats have already been booked. Please select different seats."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create booking."
    });
  }
};

// ==========================================
// 2. GET MY BOOKINGS
// ==========================================

const getMyBookings = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Please login first."
      });
    }

    const bookings = await Booking.find({
      user: req.user._id
    })
      .populate({
        path: "route",
        populate: {
          path: "bus"
        }
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings
    });

  } catch (error) {
    console.error("Get bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch your bookings."
    });
  }
};

// ==========================================
// 3. CANCEL BOOKING
// ==========================================

const cancelBooking = async (req, res) => {
  try {
    const { id } = req.params;

    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Please login first."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID."
      });
    }

    // Find the passenger's booking
    const existingBooking = await Booking.findOne({
      _id: id,
      user: req.user._id
    }).select("_id status checkedInAt");

    if (!existingBooking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found."
      });
    }

    if (existingBooking.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This booking is already cancelled."
      });
    }

    // Prevent cancellation after boarding
    if (existingBooking.checkedInAt) {
      return res.status(400).json({
        success: false,
        message:
          "This booking cannot be cancelled because the passenger has already boarded."
      });
    }

    // Atomically cancel only if the booking is
    // still confirmed and has not been checked in.
    const cancelledBooking = await Booking.findOneAndUpdate(
      {
        _id: id,
        user: req.user._id,
        status: "confirmed",
        checkedInAt: null
      },
      {
        $set: {
          status: "cancelled"
        }
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!cancelledBooking) {
      // Check whether boarding happened during cancellation
      const latestBooking = await Booking.findOne({
        _id: id,
        user: req.user._id
      }).select("_id status checkedInAt");

      if (!latestBooking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found."
        });
      }

      if (latestBooking.checkedInAt) {
        return res.status(400).json({
          success: false,
          message:
            "This booking cannot be cancelled because the passenger has already boarded."
        });
      }

      if (latestBooking.status === "cancelled") {
        return res.status(400).json({
          success: false,
          message: "This booking is already cancelled."
        });
      }

      return res.status(409).json({
        success: false,
        message:
          "Booking could not be cancelled. Please refresh and try again."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully. Your seats are now available.",
      booking: cancelledBooking
    });

  } catch (error) {
    console.error("Cancel booking error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to cancel booking."
    });
  }
};

// ==========================================
// 4. GET SEAT AVAILABILITY
// ==========================================

const getSeatAvailability = async (req, res) => {
  try {
    const { routeId } = req.params;
    const { journeyDate } = req.query;

    if (!mongoose.Types.ObjectId.isValid(routeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid route ID."
      });
    }

    const normalizedDate = normalizeJourneyDate(journeyDate);

    if (!normalizedDate) {
      return res.status(400).json({
        success: false,
        message:
          "A valid journeyDate query parameter is required (YYYY-MM-DD)."
      });
    }

    const route = await getActiveRoute(routeId);

    if (!route || !route.bus || route.bus.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active route or bus not found."
      });
    }

    if (!isRouteOperatingOnDate(route, normalizedDate)) {
      return res.status(400).json({
        success: false,
        message: "This bus does not operate on the selected journey date."
      });
    }

    const capacity = Number(route.bus.capacity);

    if (!Number.isInteger(capacity) || capacity < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus seat capacity."
      });
    }

    const bookings = await Booking.find({
      route: routeId,
      journeyDate: normalizedDate,
      status: "confirmed"
    }).select("seatNumbers");

    const bookedSeatSet = new Set(
      bookings.flatMap(
        (booking) => booking.seatNumbers || []
      )
    );

    const seats = Array.from(
      { length: capacity },
      (_, index) => {
        const seatNumber = `S${index + 1}`;

        return {
          seatNumber,
          status: bookedSeatSet.has(seatNumber)
            ? "booked"
            : "available"
        };
      }
    );

    const availableSeats = seats.filter(
      (seat) => seat.status === "available"
    ).length;

    const bookedSeats = seats.filter(
      (seat) => seat.status === "booked"
    ).length;

    return res.status(200).json({
      success: true,
      journeyDate: normalizedDate.toISOString().slice(0, 10),

      route: {
        id: route._id,
        source: route.source,
        destination: route.destination,
        fare: route.fare,
        departureTime: route.departureTime,
        arrivalTime: route.arrivalTime,
        busNumber: route.bus.busNumber,
        busType: route.bus.busType,
        capacity
      },

      totalSeats: capacity,
      availableSeats,
      bookedSeats,
      seats
    });

  } catch (error) {
    console.error("Seat availability error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch seat availability."
    });
  }
};

// ==========================================
// 5. GENERATE QR CODE E-TICKET
// ==========================================

const getBookingTicket = async (req, res) => {
  try {
    const { id } = req.params;

    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: "Please login first."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID."
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing.");

      return res.status(500).json({
        success: false,
        message: "Ticket service is not configured."
      });
    }

    const booking = await Booking.findOne({
      _id: id,
      user: req.user._id
    }).populate({
      path: "route",
      populate: {
        path: "bus"
      }
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found."
      });
    }

    if (booking.status !== "confirmed") {
      return res.status(400).json({
        success: false,
        message: "QR tickets are only available for confirmed bookings."
      });
    }

    if (!booking.route || !booking.route.bus) {
      return res.status(404).json({
        success: false,
        message: "Route or bus information is unavailable."
      });
    }

    // QR ticket remains valid until 24 hours
    // after the journey date ends.
    const journeyExpiry =
      new Date(booking.journeyDate).getTime() +
      48 * 60 * 60 * 1000;

    const remainingSeconds = Math.floor(
      (journeyExpiry - Date.now()) / 1000
    );

    if (remainingSeconds <= 0) {
      return res.status(400).json({
        success: false,
        message: "This journey has already expired."
      });
    }

    // Create a signed ticket token
    const ticketToken = jwt.sign(
      {
        bookingId: booking._id.toString(),
        purpose: "bus-ticket"
      },
      process.env.JWT_SECRET,
      {
        expiresIn: remainingSeconds,
        issuer: "busbuddy-api",
        audience: "busbuddy-ticket"
      }
    );

    // Generate QR image
    const qrCode = await QRCode.toDataURL(ticketToken, {
      errorCorrectionLevel: "H",
      type: "image/png",
      width: 320,
      margin: 2,
      color: {
        dark: "#111827",
        light: "#FFFFFF"
      }
    });

    return res.status(200).json({
      success: true,
      message: "Your digital ticket is ready.",

      ticket: {
        bookingId: booking._id,
        bookingReference: booking.bookingReference,
        status: booking.status,
        journeyDate: booking.journeyDate,
        seatNumbers: booking.seatNumbers,
        totalFare: booking.totalFare,

        route: {
          source: booking.route.source,
          destination: booking.route.destination,
          departureTime: booking.route.departureTime,
          arrivalTime: booking.route.arrivalTime
        },

        bus: {
          busNumber: booking.route.bus.busNumber,
          busType: booking.route.bus.busType
        },

        qrCode
      }
    });

  } catch (error) {
    console.error("Generate ticket error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate your digital ticket."
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  createBooking,
  getMyBookings,
  cancelBooking,
  getSeatAvailability,
  getBookingTicket
};
