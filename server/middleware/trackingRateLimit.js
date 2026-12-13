
const { rateLimit } = require("express-rate-limit");

const trackingLimiter = rateLimit({
  // Time window: 1 minute
  windowMs: 60 * 1000,

  // Maximum 120 requests per IP within 1 minute
  limit: 120,

  // Return rate-limit information in response headers
  standardHeaders: "draft-8",
  legacyHeaders: false,

  // Message when the limit is exceeded
  message: {
    success: false,
    message: "Too many GPS updates. Please try again shortly."
  }
});

module.exports = trackingLimiter;
