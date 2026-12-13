
const express = require("express");
const router = express.Router();

// Authentication controller
const {
  register,
  login,
} = require("../controllers/authController");

// Rate limiting middleware
const {
  loginLimiter,
  registerLimiter,
} = require("../middleware/rateLimitMiddleware");

// ========================================
// USER REGISTRATION
// ========================================

// Limit repeated registration attempts
router.post(
  "/register",
  registerLimiter,
  register
);

// ========================================
// USER LOGIN
// ========================================

// Limit repeated login attempts
router.post(
  "/login",
  loginLimiter,
  login
);

module.exports = router;
