
const { rateLimit } = require("express-rate-limit");

const ticketScanLimiter = rateLimit({
  // Time window: 1 minute
  windowMs: 60 * 1000,

  // Maximum 30 QR scan requests per IP
  limit: 30,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many ticket scan attempts. Please try again later."
  }
});

module.exports = ticketScanLimiter;
