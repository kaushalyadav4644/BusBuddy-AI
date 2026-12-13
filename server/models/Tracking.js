
const mongoose = require("mongoose");

const trackingSchema = new mongoose.Schema(
  {
    bus: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bus",
      required: true,
      unique: true
    },

    latitude: {
      type: Number,
      required: true,
      min: -90,
      max: 90
    },

    longitude: {
      type: Number,
      required: true,
      min: -180,
      max: 180
    },

    speed: {
      type: Number,
      default: 0,
      min: 0,
      max: 300
    },

    heading: {
      type: Number,
      default: 0,
      min: 0,
      max: 360
    },

    accuracy: {
      type: Number,
      default: null,
      min: 0
    },

    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    recordedAt: {
      type: Date,
      required: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Tracking", trackingSchema);
