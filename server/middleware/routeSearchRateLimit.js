
const { rateLimit } = require("express-rate-limit");

const routeSearchLimiter = rateLimit({
  // Time window: 1 minute
  windowMs: 60 * 1000,

  // Maximum 30 search requests per IP
  limit: 30,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many route searches. Please try again shortly."
  }
});

module.exports = routeSearchLimiter;
