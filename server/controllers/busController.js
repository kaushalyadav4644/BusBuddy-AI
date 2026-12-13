
const mongoose = require("mongoose");

const Bus = require("../models/Bus");
const User = require("../models/User");
const Route = require("../models/Route");

// ==========================================
// CREATE A NEW BUS
// ==========================================

exports.createBus = async (req, res) => {
  try {
    const {
      busNumber,
      operator,
      busType,
      capacity,
      amenities
    } = req.body || {};

    if (
      typeof busNumber !== "string" ||
      typeof operator !== "string" ||
      !busNumber.trim() ||
      !operator.trim() ||
      capacity === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Bus number, operator and capacity are required."
      });
    }

    const parsedCapacity = Number(capacity);

    if (
      !Number.isInteger(parsedCapacity) ||
      parsedCapacity < 1 ||
      parsedCapacity > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Capacity must be a valid number between 1 and 100."
      });
    }

    if (
      amenities !== undefined &&
      !Array.isArray(amenities)
    ) {
      return res.status(400).json({
        success: false,
        message: "Amenities must be provided as an array."
      });
    }

    const bus = await Bus.create({
      busNumber: busNumber.trim(),
      operator: operator.trim(),
      busType,
      capacity: parsedCapacity,
      amenities: amenities || []
    });

    return res.status(201).json({
      success: true,
      message: "Bus added successfully.",
      bus
    });

  } catch (error) {
    console.error("Create bus error:", error);

    return res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message:
        error.code === 11000
          ? "This bus number already exists."
          : "Unable to add bus."
    });
  }
};


// ==========================================
// GET ALL BUSES
// INCLUDING ASSIGNED DRIVER
// ==========================================

exports.getAllBuses = async (req, res) => {
  try {
    const buses = await Bus.find()
      .populate("assignedDriver", "name email role")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: buses.length,
      buses
    });

  } catch (error) {
    console.error("Get buses error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch buses."
    });
  }
};


// ==========================================
// GET ALL DRIVER ACCOUNTS FOR ADMIN
// ==========================================

exports.getDrivers = async (req, res) => {
  try {
    const drivers = await User.find({
      role: "driver"
    })
      .select("name email role")
      .sort({ name: 1 });

    const assignedBuses = await Bus.find({
      assignedDriver: { $ne: null }
    }).select("busNumber assignedDriver");

    const driverBusMap = new Map();

    assignedBuses.forEach((bus) => {
      if (bus.assignedDriver) {
        driverBusMap.set(
          bus.assignedDriver.toString(),
          bus.busNumber
        );
      }
    });

    const result = drivers.map((driver) => ({
      _id: driver._id,
      name: driver.name,
      email: driver.email,
      role: driver.role,
      assignedBus:
        driverBusMap.get(driver._id.toString()) || null
    }));

    return res.status(200).json({
      success: true,
      count: result.length,
      drivers: result
    });

  } catch (error) {
    console.error("Get drivers error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch drivers."
    });
  }
};


// ==========================================
// ASSIGN A DRIVER TO A BUS
// ==========================================

exports.assignDriver = async (req, res) => {
  try {
    const { id } = req.params;
    const { driverId } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus ID."
      });
    }

    if (
      typeof driverId !== "string" ||
      !mongoose.Types.ObjectId.isValid(driverId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid driver."
      });
    }

    const [bus, driver] = await Promise.all([
      Bus.findById(id),
      User.findById(driverId).select("name email role")
    ]);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found."
      });
    }

    if (!driver || driver.role !== "driver") {
      return res.status(400).json({
        success: false,
        message: "Selected account is not a registered driver."
      });
    }

    const alreadyAssigned = await Bus.findOne({
      assignedDriver: driver._id,
      _id: { $ne: bus._id }
    });

    if (alreadyAssigned) {
      return res.status(409).json({
        success: false,
        message: `This driver is already assigned to bus ${alreadyAssigned.busNumber}.`
      });
    }

    bus.assignedDriver = driver._id;

    await bus.save();

    await bus.populate(
      "assignedDriver",
      "name email role"
    );

    return res.status(200).json({
      success: true,
      message: `${driver.name} assigned to ${bus.busNumber} successfully.`,
      bus
    });

  } catch (error) {
    console.error("Assign driver error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to assign driver."
    });
  }
};


// ==========================================
// REMOVE DRIVER ASSIGNMENT
// ==========================================

exports.removeDriver = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus ID."
      });
    }

    const bus = await Bus.findById(id);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found."
      });
    }

    bus.assignedDriver = null;

    await bus.save();

    return res.status(200).json({
      success: true,
      message: "Driver assignment removed successfully.",
      bus
    });

  } catch (error) {
    console.error("Remove driver error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to remove driver assignment."
    });
  }
};


// ==========================================
// UPDATE A BUS
// ONLY ALLOWED FIELDS
// ==========================================

exports.updateBus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus ID."
      });
    }

    const allowedFields = [
      "busNumber",
      "operator",
      "busType",
      "capacity",
      "amenities",
      "status"
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body && req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update."
      });
    }

    if (
      updates.busNumber !== undefined &&
      (
        typeof updates.busNumber !== "string" ||
        !updates.busNumber.trim()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid bus number."
      });
    }

    if (typeof updates.busNumber === "string") {
      updates.busNumber = updates.busNumber.trim();
    }

    if (
      updates.operator !== undefined &&
      (
        typeof updates.operator !== "string" ||
        !updates.operator.trim()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid operator name."
      });
    }

    if (typeof updates.operator === "string") {
      updates.operator = updates.operator.trim();
    }

    if (updates.capacity !== undefined) {
      updates.capacity = Number(updates.capacity);

      if (
        !Number.isInteger(updates.capacity) ||
        updates.capacity < 1 ||
        updates.capacity > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Capacity must be between 1 and 100."
        });
      }
    }

    if (
      updates.amenities !== undefined &&
      !Array.isArray(updates.amenities)
    ) {
      return res.status(400).json({
        success: false,
        message: "Amenities must be an array."
      });
    }

    const bus = await Bus.findByIdAndUpdate(
      id,
      { $set: updates },
      {
        new: true,
        runValidators: true
      }
    ).populate("assignedDriver", "name email role");

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Bus updated successfully.",
      bus
    });

  } catch (error) {
    console.error("Update bus error:", error);

    return res.status(
      error.code === 11000 ? 409 : 400
    ).json({
      success: false,
      message:
        error.code === 11000
          ? "This bus number already exists."
          : "Unable to update bus. Check the supplied data."
    });
  }
};


// ==========================================
// DELETE A BUS
// ONLY WHEN NO ROUTES ARE CONNECTED
// ==========================================

exports.deleteBus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus ID."
      });
    }

    const bus = await Bus.findById(id);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found."
      });
    }

    // Check whether any routes use this bus
    const connectedRoute = await Route.findOne({
      bus: bus._id
    }).select("_id");

    if (connectedRoute) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete this bus because routes are connected to it. Delete its routes first."
      });
    }

    await Bus.findByIdAndDelete(bus._id);

    return res.status(200).json({
      success: true,
      message: "Bus deleted successfully."
    });

  } catch (error) {
    console.error("Delete bus error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete bus."
    });
  }
};


// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = exports;
