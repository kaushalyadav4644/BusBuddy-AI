
const express = require("express");
const router = express.Router();

// ========================================
// BOOKING CONTROLLER
// ========================================

const {
  createBooking,
  getMyBookings,
  cancelBooking,
  getSeatAvailability
} = require("../controllers/bookingController");

// ========================================
// QR TICKET CONTROLLER
// ========================================

const {
  getBookingTicket,
  getBookingTicketPDF,
  scanTicket
} = require("../controllers/ticketController");

// ========================================
// DRIVER MANIFEST CONTROLLER
// ========================================

const {
  getDriverManifest
} = require("../controllers/driverManifestController");

// ========================================
// AUTHENTICATION MIDDLEWARE
// ========================================

const {
  protect,
  driverOnly,
  passengerOnly
} = require("../middleware/authMiddleware");

// ========================================
// RATE LIMITERS
// ========================================

const ticketScanLimiter = require("../middleware/ticketScanRateLimit");
const bookingLimiter = require("../middleware/bookingRateLimit");

// ========================================
// ALL ROUTES REQUIRE AUTHENTICATION
// ========================================

router.use(protect);

// ========================================
// DRIVER ROUTES
// ========================================

// Get passenger manifest
router.get(
  "/driver-manifest",
  driverOnly,
  getDriverManifest
);

// Scan passenger QR ticket
router.post(
  "/scan-ticket",
  driverOnly,
  ticketScanLimiter,
  scanTicket
);

// ========================================
// PASSENGER ROUTES
// ========================================

// Check seat availability
router.get(
  "/availability/:routeId",
  passengerOnly,
  getSeatAvailability
);

// Get passenger bookings
router.get(
  "/my-bookings",
  passengerOnly,
  getMyBookings
);

// Generate passenger QR ticket
router.get(
  "/:id/ticket",
  passengerOnly,
  getBookingTicket
);

// Download passenger PDF ticket
router.get(
  "/:id/ticket/pdf",
  passengerOnly,
  getBookingTicketPDF
);

// Create new booking
router.post(
  "/",
  passengerOnly,
  bookingLimiter,
  createBooking
);

// Cancel booking
router.patch(
  "/:id/cancel",
  passengerOnly,
  cancelBooking
);

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;
