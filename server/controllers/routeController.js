
const mongoose = require("mongoose");

const Route = require("../models/Route");
const Bus = require("../models/Bus");
const Booking = require("../models/Booking");

// ==========================================
// HELPER: ESCAPE REGEX SPECIAL CHARACTERS
// ==========================================

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};


// ==========================================
// ADMIN: CREATE A ROUTE
// ==========================================

exports.createRoute = async (req, res) => {
  try {
    const {
      bus,
      source,
      destination,
      stops,
      distance,
      duration,
      fare,
      departureTime,
      arrivalTime,
      operatingDays
    } = req.body || {};

    // Validate required fields
    if (
      !bus ||
      typeof source !== "string" ||
      typeof destination !== "string" ||
      distance == null ||
      duration == null ||
      fare == null ||
      !departureTime ||
      !arrivalTime
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required route details."
      });
    }

    // Validate bus ID
    if (!mongoose.Types.ObjectId.isValid(bus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid bus ID."
      });
    }

    const cleanSource = source.trim();
    const cleanDestination = destination.trim();

    if (!cleanSource || !cleanDestination) {
      return res.status(400).json({
        success: false,
        message: "Source and destination cannot be empty."
      });
    }

    if (
      cleanSource.length > 100 ||
      cleanDestination.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Source and destination cannot exceed 100 characters."
      });
    }

    if (
      cleanSource.toLowerCase() ===
      cleanDestination.toLowerCase()
    ) {
      return res.status(400).json({
        success: false,
        message: "Source and destination must be different."
      });
    }

    // Validate numeric fields
    const parsedDistance = Number(distance);
    const parsedDuration = Number(duration);
    const parsedFare = Number(fare);

    if (
      !Number.isFinite(parsedDistance) ||
      parsedDistance <= 0 ||
      !Number.isFinite(parsedDuration) ||
      parsedDuration <= 0 ||
      !Number.isFinite(parsedFare) ||
      parsedFare < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid distance, duration and fare."
      });
    }

    // Check bus existence
    const busExists = await Bus.findById(bus);

    if (!busExists) {
      return res.status(404).json({
        success: false,
        message: "Selected bus does not exist."
      });
    }

    // Create route
    const route = await Route.create({
      bus,
      source: cleanSource,
      destination: cleanDestination,
      stops,
      distance: parsedDistance,
      duration: parsedDuration,
      fare: parsedFare,
      departureTime,
      arrivalTime,
      operatingDays
    });

    const populatedRoute = await route.populate("bus");

    return res.status(201).json({
      success: true,
      message: "Route created successfully.",
      route: populatedRoute
    });

  } catch (error) {
    console.error("Create route error:", error);

    return res.status(400).json({
      success: false,
      message: "Unable to create route. Check the supplied data."
    });
  }
};


// ==========================================
// PUBLIC: SEARCH ROUTES
// ==========================================

exports.searchRoutes = async (req, res) => {
  try {
    const { source, destination } = req.query;

    // Validate input types
    if (
      typeof source !== "string" ||
      typeof destination !== "string" ||
      !source.trim() ||
      !destination.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid source and destination."
      });
    }

    const cleanSource = source.trim();
    const cleanDestination = destination.trim();

    // Limit search input length
    if (
      cleanSource.length > 100 ||
      cleanDestination.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Source and destination cannot exceed 100 characters."
      });
    }

    // Escape regex special characters
    const safeSource = escapeRegex(cleanSource);
    const safeDestination = escapeRegex(cleanDestination);

    const routes = await Route.find({
      source: {
        $regex: `^${safeSource}$`,
        $options: "i"
      },
      destination: {
        $regex: `^${safeDestination}$`,
        $options: "i"
      },
      status: "active"
    })
      .populate({
        path: "bus",
        match: { status: "active" },
        select: "busNumber operator busType capacity amenities"
      })
      .sort({ fare: 1 })
      .limit(50);

    const availableRoutes = routes.filter(
      (route) => route.bus
    );

    return res.status(200).json({
      success: true,
      count: availableRoutes.length,
      routes: availableRoutes
    });

  } catch (error) {
    console.error("Route search error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search routes."
    });
  }
};


// ==========================================
// ADMIN: GET ALL ROUTES
// ==========================================

exports.getAllRoutes = async (req, res) => {
  try {
    const routes = await Route.find()
      .populate("bus")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: routes.length,
      routes
    });

  } catch (error) {
    console.error("Get routes error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch routes."
    });
  }
};


// ==========================================
// ADMIN: UPDATE A ROUTE
// ==========================================

exports.updateRoute = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate route ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid route ID."
      });
    }

    // Only allow approved fields
    const allowedFields = [
      "bus",
      "source",
      "destination",
      "stops",
      "distance",
      "duration",
      "fare",
      "departureTime",
      "arrivalTime",
      "operatingDays",
      "status"
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (
        req.body &&
        req.body[field] !== undefined
      ) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update."
      });
    }

    // Validate source
    if (updates.source !== undefined) {
      if (
        typeof updates.source !== "string" ||
        !updates.source.trim() ||
        updates.source.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid source."
        });
      }

      updates.source = updates.source.trim();
    }

    // Validate destination
    if (updates.destination !== undefined) {
      if (
        typeof updates.destination !== "string" ||
        !updates.destination.trim() ||
        updates.destination.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid destination."
        });
      }

      updates.destination = updates.destination.trim();
    }

    // Check source and destination are different
    const existingRoute = await Route.findById(id);

    if (!existingRoute) {
      return res.status(404).json({
        success: false,
        message: "Route not found."
      });
    }

    const finalSource =
      updates.source !== undefined
        ? updates.source
        : existingRoute.source;

    const finalDestination =
      updates.destination !== undefined
        ? updates.destination
        : existingRoute.destination;

    if (
      finalSource.toLowerCase() ===
      finalDestination.toLowerCase()
    ) {
      return res.status(400).json({
        success: false,
        message: "Source and destination must be different."
      });
    }

    // Validate bus if changed
    if (updates.bus !== undefined) {
      if (
        !mongoose.Types.ObjectId.isValid(updates.bus)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid bus ID."
        });
      }

      const busExists = await Bus.findById(updates.bus);

      if (!busExists) {
        return res.status(404).json({
          success: false,
          message: "Selected bus does not exist."
        });
      }
    }

    // Validate numeric fields
    for (const field of ["distance", "duration", "fare"]) {
      if (updates[field] !== undefined) {
        const value = Number(updates[field]);

        if (
          !Number.isFinite(value) ||
          (field === "fare" ? value < 0 : value <= 0)
        ) {
          return res.status(400).json({
            success: false,
            message: `Please provide a valid ${field}.`
          });
        }

        updates[field] = value;
      }
    }

    const route = await Route.findByIdAndUpdate(
      id,
      { $set: updates },
      {
        new: true,
        runValidators: true
      }
    ).populate("bus");

    return res.status(200).json({
      success: true,
      message: "Route updated successfully.",
      route
    });

  } catch (error) {
    console.error("Update route error:", error);

    return res.status(400).json({
      success: false,
      message: "Unable to update route. Check the supplied data."
    });
  }
};


// ==========================================
// ADMIN: DELETE A ROUTE SAFELY
// ==========================================

exports.deleteRoute = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate route ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid route ID."
      });
    }

    // Find route
    const route = await Route.findById(id);

    if (!route) {
      return res.status(404).json({
        success: false,
        message: "Route not found."
      });
    }

    // Check whether any booking records exist
    // Confirmed and cancelled records are both protected
    const existingBooking = await Booking.exists({
      route: route._id
    });

    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete this route because booking records are connected to it."
      });
    }

    // Delete route
    await Route.findByIdAndDelete(route._id);

    return res.status(200).json({
      success: true,
      message: "Route deleted successfully."
    });

  } catch (error) {
    console.error("Delete route error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete route."
    });
  }
};


// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = exports;
