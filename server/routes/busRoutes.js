
const express = require("express");
const router = express.Router();

const {
  createBus,
  getAllBuses,
  getDrivers,
  assignDriver,
  removeDriver,
  updateBus,
  deleteBus
} = require("../controllers/busController");

const {
  protect,
  adminOnly
} = require("../middleware/authMiddleware");

// All bus management routes require admin access
router.use(protect, adminOnly);

// Driver management
router.get("/drivers", getDrivers);
router.put("/:id/assign-driver", assignDriver);
router.delete("/:id/assign-driver", removeDriver);

// Bus management
router.post("/", createBus);
router.get("/", getAllBuses);
router.put("/:id", updateBus);
router.delete("/:id", deleteBus);

module.exports = router;
