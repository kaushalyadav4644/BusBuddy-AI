const mongoose = require("mongoose");
const User = require("../models/User");
const Bus = require("../models/Bus");

// ========================================
// GET ALL REGISTERED DRIVERS
// ========================================
exports.getAllDrivers = async (req, res) => {
  try {
    const drivers = await User.find({ role: "driver" })
      .select("name email createdAt")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: drivers.length,
      drivers
    });

  } catch (error) {
    console.error("Get drivers error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch drivers."
    });
  }
};

// ========================================
// GET BUSES AND ASSIGNED DRIVERS
// ========================================
exports.getDriverAssignments = async (req, res) => {
  try {
    const buses = await Bus.find()
      .select("busNumber operator busType assignedDriver status")
      .populate("assignedDriver", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: buses.length,
      buses
    });

  } catch (error) {
    console.error("Get assignments error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch driver assignments."
    });
  }
};

// ========================================
// ASSIGN DRIVER TO BUS
// ========================================
exports.assignDriver = async (req, res) => {
  try {
    const { busId } = req.params;
    const { driverId } = req.body;

    // Validate IDs
    if (
      !mongoose.Types.ObjectId.isValid(busId) ||
      !mongoose.Types.ObjectId.isValid(driverId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid bus ID and driver ID are required."
      });
    }

    // Find active bus
    const bus = await Bus.findById(busId);

    if (!bus || bus.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active bus not found."
      });
    }

    // Verify driver account
    const driver = await User.findOne({
      _id: driverId,
      role: "driver"
    }).select("name email role");

    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Registered driver not found."
      });
    }

    // Prevent assigning one driver to multiple active buses
    const existingAssignment = await Bus.findOne({
      _id: { $ne: busId },
      assignedDriver: driverId,
      status: "active"
    });

    if (existingAssignment) {
      return res.status(409).json({
        success: false,
        message: `This driver is already assigned to bus ${existingAssignment.busNumber}.`
      });
    }

    // Save assignment
    bus.assignedDriver = driverId;
    await bus.save();

    // Return updated bus with driver details
    const updatedBus = await Bus.findById(busId)
      .populate("assignedDriver", "name email");

    return res.status(200).json({
      success: true,
      message: "Driver assigned successfully.",
      bus: updatedBus
    });

  } catch (error) {
    console.error("Assign driver error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to assign driver."
    });
  }
};

// ========================================
// REMOVE DRIVER ASSIGNMENT
// ========================================
exports.removeDriverAssignment = async (req, res) => {
  try {
    const { busId } = req.params;

    // Validate bus ID
    if (!mongoose.Types.ObjectId.isValid(busId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus ID."
      });
    }

    const bus = await Bus.findById(busId);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found."
      });
    }

    if (!bus.assignedDriver) {
      return res.status(400).json({
        success: false,
        message: "No driver is currently assigned to this bus."
      });
    }

    // Remove assignment
    bus.assignedDriver = null;
    await bus.save();

    return res.status(200).json({
      success: true,
      message: "Driver assignment removed successfully."
    });

  } catch (error) {
    console.error("Remove assignment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove driver assignment."
    });
  }
};