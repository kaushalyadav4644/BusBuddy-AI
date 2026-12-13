
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const QRCode = require("qrcode");
const PDFDocument = require("pdfkit");

const Booking = require("../models/Booking");

// ==========================================
// HELPER: GET TODAY'S DATE IN INDIA
// ==========================================

const getIndiaDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

// ==========================================
// HELPER: GET JOURNEY END TIME
// Journey date is stored at UTC midnight.
// India journey day ends at 18:29:59.999 UTC.
// ==========================================

const getJourneyEndTime = (journeyDate) => {
  const endTime = new Date(journeyDate);
  endTime.setUTCHours(18, 29, 59, 999);
  return endTime;
};

// ==========================================
// HELPER: CREATE SIGNED QR TOKEN
// ==========================================

const generateTicketToken = (booking) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing from environment.");
  }

  const expiresAt = getJourneyEndTime(booking.journeyDate);

  const expiresInSeconds = Math.floor(
    (expiresAt.getTime() - Date.now()) / 1000
  );

  if (expiresInSeconds <= 0) {
    throw new Error("This journey ticket has expired.");
  }

  return jwt.sign(
    {
      bookingId: booking._id.toString(),
      purpose: "bus-ticket",
    },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      issuer: "busbuddy-api",
      audience: "busbuddy-ticket",
      expiresIn: expiresInSeconds,
    }
  );
};

// ==========================================
// HELPER: GET PASSENGER BOOKING
// ==========================================

const getPassengerBooking = async (bookingId, userId) => {
  return Booking.findOne({
    _id: bookingId,
    user: userId,
  })
    .populate({
      path: "route",
      populate: {
        path: "bus",
      },
    })
    .populate("user", "name email");
};

// ==========================================
// HELPER: VALIDATE TICKET BOOKING
// ==========================================

const validateTicketBooking = (booking) => {
  if (!booking) {
    return "Booking not found.";
  }

  if (booking.status !== "confirmed") {
    return "Cancelled bookings cannot generate tickets.";
  }

  if (!booking.route || !booking.route.bus) {
    return "Bus or route information is unavailable.";
  }

  if (booking.checkedInAt) {
    return "This ticket has already been used for boarding.";
  }

  const expiresAt = getJourneyEndTime(booking.journeyDate);

  if (expiresAt.getTime() <= Date.now()) {
    return "This journey ticket has expired.";
  }

  return null;
};

// ==========================================
// 1. GENERATE PASSENGER QR E-TICKET
// GET /api/bookings/:id/ticket
// ==========================================

const getBookingTicket = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await getPassengerBooking(id, req.user._id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    const validationError = validateTicketBooking(booking);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const ticketToken = generateTicketToken(booking);

    const qrCode = await QRCode.toDataURL(ticketToken, {
      errorCorrectionLevel: "H",
      width: 300,
      margin: 2,
    });

    const ticket = {
      bookingId: booking._id,
      bookingReference: booking.bookingReference,
      journeyDate: booking.journeyDate,
      seatNumbers: booking.seatNumbers,
      totalFare: booking.totalFare,
      status: booking.status,

      passenger: {
        name: booking.user?.name || "Passenger",
        email: booking.user?.email || "",
      },

      qrCode,

      route: {
        source: booking.route.source,
        destination: booking.route.destination,
        departureTime: booking.route.departureTime,
        arrivalTime: booking.route.arrivalTime,
      },

      bus: {
        busNumber: booking.route.bus.busNumber,
        busType: booking.route.bus.busType,
        operator: booking.route.bus.operator,
      },
    };

    return res.status(200).json({
      success: true,
      ticket,
    });
  } catch (error) {
    console.error("Generate ticket error:", error);

    return res.status(500).json({
      success: false,
      message:
        error.message === "This journey ticket has expired."
          ? error.message
          : "Unable to generate ticket.",
    });
  }
};

// ==========================================
// 2. GENERATE PDF BUS TICKET
// GET /api/bookings/:id/ticket/pdf
// ==========================================

const getBookingTicketPDF = async (req, res) => {
  let doc;

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID.",
      });
    }

    const booking = await getPassengerBooking(id, req.user._id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    const validationError = validateTicketBooking(booking);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    // Generate signed QR token.
    const ticketToken = generateTicketToken(booking);

    // Generate QR image buffer.
    const qrBuffer = await QRCode.toBuffer(ticketToken, {
      errorCorrectionLevel: "H",
      width: 350,
      margin: 2,
    });

    // Format journey date.
    const journeyDate = new Date(
      booking.journeyDate
    ).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });

    // Booking information.
    const passengerName = booking.user?.name || "Passenger";
    const passengerEmail = booking.user?.email || "Not available";

    const route = booking.route;
    const bus = booking.route.bus;

    const seats = Array.isArray(booking.seatNumbers)
      ? booking.seatNumbers.join(", ")
      : "Not available";

    const bookingReference =
      booking.bookingReference || booking._id.toString();

    const safeReference = String(bookingReference).replace(
      /[^a-zA-Z0-9_-]/g,
      ""
    );

    const filename = `BusBuddy-${safeReference || "Ticket"}.pdf`;

    // Create PDF document.
    doc = new PDFDocument({
      size: "A4",
      margin: 45,
      info: {
        Title: "BusBuddy E-Ticket",
        Author: "BusBuddy",
        Subject: "Passenger Bus Ticket",
      },
    });

    // Handle PDF errors.
    doc.on("error", (error) => {
      console.error("PDF generation error:", error);

      if (!res.headersSent) {
        res.status(500).end();
      } else if (!res.destroyed) {
        res.destroy(error);
      }
    });

    // Set response headers.
    res.setHeader("Content-Type", "application/pdf");

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );

    res.setHeader("Cache-Control", "private, no-store");

    // Stream PDF to browser.
    doc.pipe(res);

    // ======================================
    // HEADER
    // ======================================

    doc
      .rect(0, 0, 595.28, 125)
      .fill("#123B64");

    doc
      .fillColor("#FFFFFF")
      .font("Helvetica-Bold")
      .fontSize(28)
      .text("BUS BUDDY", 45, 32);

    doc
      .font("Helvetica")
      .fontSize(10)
      .text("YOUR JOURNEY, OUR PRIORITY", 47, 70);

    doc
      .font("Helvetica-Bold")
      .fontSize(18)
      .text("E-TICKET", 420, 48, {
        width: 125,
        align: "right",
      });

    // ======================================
    // BOOKING REFERENCE
    // ======================================

    doc
      .fillColor("#123B64")
      .font("Helvetica-Bold")
      .fontSize(11)
      .text("BOOKING REFERENCE", 45, 150);

    doc
      .fillColor("#111827")
      .fontSize(20)
      .text(String(bookingReference), 45, 170);

    doc
      .fillColor("#15803D")
      .fontSize(10)
      .text("BOOKING CONFIRMED", 45, 205);

    // ======================================
    // JOURNEY DETAILS
    // ======================================

    doc
      .moveTo(45, 230)
      .lineTo(550, 230)
      .strokeColor("#D1D5DB")
      .stroke();

    doc
      .fillColor("#123B64")
      .font("Helvetica-Bold")
      .fontSize(15)
      .text("JOURNEY DETAILS", 45, 248);

    // Reusable detail row.
    const addDetail = (label, value, y) => {
      doc
        .fillColor("#6B7280")
        .font("Helvetica-Bold")
        .fontSize(9)
        .text(label, 45, y, {
          width: 125,
        });

      doc
        .fillColor("#111827")
        .font("Helvetica")
        .fontSize(10)
        .text(String(value ?? "Not available"), 180, y, {
          width: 340,
          lineBreak: false,
        });
    };

    addDetail("PASSENGER", passengerName, 280);
    addDetail("EMAIL", passengerEmail, 307);
    addDetail("FROM", route.source, 334);
    addDetail("TO", route.destination, 361);
    addDetail("TRAVEL DATE", journeyDate, 388);
    addDetail("BUS NUMBER", bus.busNumber, 415);
    addDetail("BUS TYPE", bus.busType, 442);
    addDetail("OPERATOR", bus.operator, 469);
    addDetail("DEPARTURE", route.departureTime, 496);
    addDetail("ARRIVAL", route.arrivalTime, 523);
    addDetail("SEAT NUMBERS", seats, 550);

    // ======================================
    // FARE DETAILS
    // ======================================

    doc
      .roundedRect(45, 590, 505, 55, 8)
      .fill("#EFF6FF");

    doc
      .fillColor("#123B64")
      .font("Helvetica-Bold")
      .fontSize(12)
      .text("TOTAL FARE", 65, 612);

    doc
      .fillColor("#111827")
      .fontSize(19)
      .text(
        `INR ${Number(booking.totalFare || 0).toFixed(2)}`,
        300,
        608,
        {
          width: 225,
          align: "right",
        }
      );

    // ======================================
    // QR CODE
    // ======================================

    doc
      .fillColor("#123B64")
      .font("Helvetica-Bold")
      .fontSize(13)
      .text("BOARDING QR CODE", 45, 665);

    doc.image(qrBuffer, 45, 687, {
      width: 115,
      height: 115,
    });

    doc
      .fillColor("#374151")
      .font("Helvetica")
      .fontSize(10)
      .text(
        "Present this QR code to the driver when boarding.",
        185,
        710,
        {
          width: 330,
        }
      );

    doc
      .fontSize(9)
      .text(
        "Your ticket contains a digitally signed QR code.",
        185,
        733,
        {
          width: 330,
        }
      );

    doc
      .fontSize(9)
      .text(
        "Please arrive at your boarding point before departure.",
        185,
        756,
        {
          width: 330,
        }
      );

    // ======================================
    // FOOTER
    // ======================================

    doc
      .moveTo(45, 815)
      .lineTo(550, 815)
      .strokeColor("#D1D5DB")
      .stroke();

    doc
      .fillColor("#6B7280")
      .font("Helvetica")
      .fontSize(8)
      .text(
        "Generated by BusBuddy | Keep your ticket safe.",
        45,
        822,
        {
          width: 505,
          align: "center",
        }
      );

    // Finish PDF.
    doc.end();
  } catch (error) {
    console.error("PDF ticket generation error:", error);

    if (doc && !doc.destroyed) {
      doc.destroy();
    }

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message:
          error.message === "This journey ticket has expired."
            ? error.message
            : "Unable to generate PDF ticket.",
      });
    }

    if (!res.destroyed) {
      res.destroy(error);
    }
  }
};

// ==========================================
// 3. DRIVER SCANS PASSENGER QR CODE
// POST /api/bookings/scan-ticket
// ==========================================

const scanTicket = async (req, res) => {
  try {
    // Verify driver role.
    if (!req.user || req.user.role !== "driver") {
      return res.status(403).json({
        success: false,
        message: "Only drivers can verify passenger tickets.",
      });
    }

    const { ticketToken } = req.body;

    if (
      typeof ticketToken !== "string" ||
      !ticketToken.trim() ||
      ticketToken.length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid QR ticket is required.",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from environment.");
    }

    // Verify signed QR token.
    let decoded;

    try {
      decoded = jwt.verify(
        ticketToken.trim(),
        process.env.JWT_SECRET,
        {
          algorithms: ["HS256"],
          issuer: "busbuddy-api",
          audience: "busbuddy-ticket",
        }
      );
    } catch (tokenError) {
      return res.status(400).json({
        success: false,
        message:
          tokenError.name === "TokenExpiredError"
            ? "This ticket has expired."
            : "Invalid ticket QR code.",
      });
    }

    // Validate ticket payload.
    if (
      decoded.purpose !== "bus-ticket" ||
      !mongoose.Types.ObjectId.isValid(decoded.bookingId)
    ) {
      return res.status(400).json({
        success: false,
        message: "This is not a valid BusBuddy ticket.",
      });
    }

    // Find booking.
    const booking = await Booking.findById(decoded.bookingId)
      .populate({
        path: "route",
        populate: {
          path: "bus",
        },
      })
      .populate("user", "name email");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking does not exist.",
      });
    }

    if (booking.status !== "confirmed") {
      return res.status(400).json({
        success: false,
        message: "This booking has been cancelled.",
      });
    }

    if (!booking.route || !booking.route.bus) {
      return res.status(400).json({
        success: false,
        message: "Bus or route information is missing.",
      });
    }

    // Verify driver assignment.
    const assignedDriver =
      booking.route.bus.assignedDriver?.toString();

    if (
      !assignedDriver ||
      assignedDriver !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "This bus is not assigned to you.",
      });
    }

    // Verify journey date.
    const journeyDate = new Date(booking.journeyDate)
      .toISOString()
      .slice(0, 10);

    if (journeyDate !== getIndiaDate()) {
      return res.status(400).json({
        success: false,
        message: `This ticket is for ${journeyDate}, not today's journey.`,
      });
    }

    // Prevent duplicate scans.
    if (booking.checkedInAt) {
      return res.status(409).json({
        success: false,
        alreadyCheckedIn: true,
        message: "Passenger has already checked in.",

        booking: {
          bookingReference: booking.bookingReference,
          checkedInAt: booking.checkedInAt,
        },
      });
    }

    // Atomically mark passenger as checked in.
    const checkedInBooking = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        status: "confirmed",
        checkedInAt: null,
      },
      {
        $set: {
          checkedInAt: new Date(),
          checkedInBy: req.user._id,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!checkedInBooking) {
      const latestBooking = await Booking.findById(booking._id);

      if (latestBooking?.checkedInAt) {
        return res.status(409).json({
          success: false,
          alreadyCheckedIn: true,
          message: "Passenger has already checked in.",

          booking: {
            bookingReference: latestBooking.bookingReference,
            checkedInAt: latestBooking.checkedInAt,
          },
        });
      }

      return res.status(409).json({
        success: false,
        message: "Unable to check in this ticket. Please try again.",
      });
    }

    // Successful boarding response.
    return res.status(200).json({
      success: true,
      alreadyCheckedIn: false,
      message: "Ticket verified. Passenger successfully checked in!",

      booking: {
        bookingId: checkedInBooking._id,
        bookingReference: checkedInBooking.bookingReference,

        passengerName: booking.user?.name || "Passenger",
        passengerEmail: booking.user?.email || "",

        source: booking.route.source,
        destination: booking.route.destination,

        busNumber: booking.route.bus.busNumber,

        journeyDate: checkedInBooking.journeyDate,
        seatNumbers: checkedInBooking.seatNumbers,
        totalFare: checkedInBooking.totalFare,

        checkedInAt: checkedInBooking.checkedInAt,
      },
    });
  } catch (error) {
    console.error("Scan ticket error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify ticket.",
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  getBookingTicket,
  getBookingTicketPDF,
  scanTicket,
};
