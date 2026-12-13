
const express = require("express");
const router = express.Router();

const {
  protect,
  adminOnly
} = require("../middleware/authMiddleware");

// ==========================================
// USER PROFILE
// Any authenticated user can access
// ==========================================

router.get("/profile", protect, (req, res) => {
  try {
    // Prevent caching of private user information
    res.set("Cache-Control", "no-store");

    return res.status(200).json({
      success: true,
      message: "User profile retrieved successfully.",
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role
      }
    });

  } catch (error) {
    console.error("Profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve user profile."
    });
  }
});


// ==========================================
// ADMIN API
// Only administrators can access
// ==========================================

router.get("/admin", protect, adminOnly, (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Welcome to the BusBuddy AI Admin API."
  });
});


// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
