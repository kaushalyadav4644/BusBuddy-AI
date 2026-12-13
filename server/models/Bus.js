
const mongoose = require("mongoose");

const busSchema = new mongoose.Schema(
  {
    // Bus registration number
    busNumber: {
      type: String,
      required: [true, "Bus number is required"],
      unique: true,
      trim: true,
      uppercase: true
    },

    // Bus operator/company name
    operator: {
      type: String,
      required: [true, "Bus operator is required"],
      trim: true
    },

    // Bus category
    busType: {
      type: String,
      enum: [
        "AC",
        "Non-AC",
        "Sleeper",
        "Seater",
        "AC Sleeper"
      ],
      default: "Non-AC"
    },

    // Total number of seats
    capacity: {
      type: Number,
      required: [true, "Bus capacity is required"],
      min: [1, "Capacity must be at least 1"],
      max: [100, "Capacity cannot exceed 100"]
    },

    // Available bus facilities
    amenities: [
      {
        type: String,
        trim: true
      }
    ],

    // Driver assigned to this bus
    assignedDriver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    // Bus availability status
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    }
  },
  {
    timestamps: true
  }
);

// Export Bus model
module.exports = mongoose.model("Bus", busSchema);
