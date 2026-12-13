
const express = require("express");
const router = express.Router();

// GPS tracking controllers
const {
  updateLocation,
  getCurrentLocation
} = require("../controllers/trackingController");

// GPS history controller
const {
  getBusLocationHistory
} = require("../controllers/trackingHistoryController");

// ETA controller
const {
  getBookingETA
} = require("../controllers/etaController");

// Authentication middleware
const {
  protect,
  authorizeRoles
} = require("../middleware/authMiddleware");

// Rate limiter
const trackingLimiter = require("../middleware/trackingRateLimit");

// ==========================================
// 1. UPDATE BUS GPS LOCATION
// POST /api/tracking/:busId/location
// ==========================================

router.post(
  "/:busId/location",
  protect,
  authorizeRoles("driver", "admin"),
  trackingLimiter,
  updateLocation
);

// ==========================================
// 2. GET CURRENT BUS LOCATION
// GET /api/tracking/:busId/current
// ==========================================

router.get(
  "/:busId/current",
  protect,
  trackingLimiter,
  getCurrentLocation
);

// ==========================================
// 3. GET BUS GPS HISTORY
// GET /api/tracking/:busId/history
// ==========================================

router.get(
  "/:busId/history",
  protect,
  trackingLimiter,
  getBusLocationHistory
);

// ==========================================
// 4. GET BOOKING ETA
// GET /api/tracking/booking/:bookingId/eta
// ==========================================

router.get(
  "/booking/:bookingId/eta",
  protect,
  trackingLimiter,
  getBookingETA
);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
