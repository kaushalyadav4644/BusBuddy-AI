
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// ========================================
// VERIFY USER TOKEN
// ========================================

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Please log in to access this resource."
      });
    }

    const token = authHeader.split(" ")[1];

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing.");
      return res.status(500).json({
        success: false,
        message: "Authentication service unavailable."
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      { algorithms: ["HS256"] }
    );

    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found."
      });
    }

    req.user = user;

    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token."
    });
  }
};


// ========================================
// ROLE-BASED ACCESS CONTROL
// ========================================

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Please log in first."
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource."
      });
    }

    next();
  };
};


// ========================================
// SHORTCUT MIDDLEWARES
// ========================================

const adminOnly = authorizeRoles("admin");

const driverOnly = authorizeRoles("driver");

const passengerOnly = authorizeRoles("user");


// ========================================
// EXPORT ALL MIDDLEWARES
// ========================================

module.exports = {
  protect,
  authorizeRoles,
  adminOnly,
  driverOnly,
  passengerOnly
};
