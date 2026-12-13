
const mongoose = require("mongoose");

const routeSchema = new mongoose.Schema(
  {
    bus: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bus",
      required: true
    },

    source: {
      type: String,
      required: true,
      trim: true
    },

    destination: {
      type: String,
      required: true,
      trim: true
    },

    stops: [{
      type: String,
      trim: true
    }],

    distance: {
      type: Number,
      required: true,
      min: 0
    },

    duration: {
      type: Number,
      required: true,
      min: 1
    },

    fare: {
      type: Number,
      required: true,
      min: 0
    },

    departureTime: {
      type: String,
      required: true
    },

    arrivalTime: {
      type: String,
      required: true
    },

    operatingDays: [{
      type: String,
      enum: [
        "Monday", "Tuesday", "Wednesday",
        "Thursday", "Friday", "Saturday", "Sunday"
      ]
    }],

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Route", routeSchema);
