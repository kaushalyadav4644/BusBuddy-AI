const express = require("express");
const router = express.Router();

const {
  getAllDrivers,
  getDriverAssignments,
  assignDriver,
  removeDriverAssignment
} = require("../controllers/driverController");

const {
  protect,
  adminOnly
} = require("../middleware/authMiddleware");

// All driver management APIs require admin access
router.use(protect, adminOnly);

// Get all registered drivers
router.get("/", getAllDrivers);

// Get buses with their assigned drivers
router.get("/assignments", getDriverAssignments);

// Assign a driver to a bus
router.put("/assign/:busId", assignDriver);

// Remove driver assignment
router.delete("/assign/:busId", removeDriverAssignment);

module.exports = router;