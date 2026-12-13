
const { rateLimit } = require("express-rate-limit");

const bookingLimiter = rateLimit({
  // Time window: 15 minutes
  windowMs: 15 * 60 * 1000,

  // Maximum 10 booking attempts per IP
  limit: 10,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many booking attempts. Please try again after 15 minutes."
  }
});

module.exports = bookingLimiter;
