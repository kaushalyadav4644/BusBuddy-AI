
const { rateLimit } = require("express-rate-limit");

// ========================================
// LOGIN RATE LIMITER
// ========================================

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes

  limit: 10, // Maximum 10 attempts per IP

  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many login attempts. Please try again after 15 minutes.",
  },
});

// ========================================
// REGISTRATION RATE LIMITER
// ========================================

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour

  limit: 5, // Maximum 5 registrations per IP

  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message:
      "Too many registration attempts. Please try again later.",
  },
});

module.exports = {
  loginLimiter,
  registerLimiter,
};
