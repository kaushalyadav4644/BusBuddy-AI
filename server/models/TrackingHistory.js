
const mongoose = require("mongoose");

const trackingHistorySchema = new mongoose.Schema(
  {
    // Bus whose location was recorded

    bus: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bus",
      required: true
    },

    // GPS coordinates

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

    // Bus speed in km/h

    speed: {
      type: Number,
      default: 0,
      min: 0,
      max: 300
    },

    // Direction in degrees

    heading: {
      type: Number,
      default: 0,
      min: 0,
      max: 360
    },

    // GPS accuracy in meters

    accuracy: {
      type: Number,
      default: null,
      min: 0,
      max: 10000
    },

    // Driver who sent the location

    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // Time when GPS location was recorded

    recordedAt: {
      type: Date,
      required: true,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

// ==========================================
// DATABASE INDEXES
// ==========================================

// Efficient bus history retrieval

trackingHistorySchema.index({
  bus: 1,
  recordedAt: -1
});

// Efficient driver history retrieval

trackingHistorySchema.index({
  driver: 1,
  recordedAt: -1
});

// ==========================================
// EXPORT MODEL
// ==========================================

module.exports = mongoose.model(
  "TrackingHistory",
  trackingHistorySchema
);
