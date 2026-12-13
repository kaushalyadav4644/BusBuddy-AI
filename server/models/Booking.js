
const mongoose = require("mongoose");
const crypto = require("crypto");

const bookingSchema = new mongoose.Schema(
  {
    // ==========================================
    // UNIQUE BOOKING REFERENCE
    // ==========================================
    bookingReference: {
      type: String,
      unique: true,
      required: true,
      default: () =>
        `BB${crypto.randomBytes(4).toString("hex").toUpperCase()}`
    },

    // ==========================================
    // PASSENGER WHO MADE THE BOOKING
    // ==========================================
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    // ==========================================
    // SELECTED BUS ROUTE
    // ==========================================
    route: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Route",
      required: true
    },

    // ==========================================
    // DATE OF TRAVEL
    // ==========================================
    journeyDate: {
      type: Date,
      required: [true, "Journey date is required"]
    },

    // ==========================================
    // TOTAL NUMBER OF SEATS
    // ==========================================
    seats: {
      type: Number,
      required: true,
      min: 1,
      max: 6
    },

    // ==========================================
    // SELECTED SEAT NUMBERS
    // ==========================================
    seatNumbers: {
      type: [String],
      required: true,
      default: [],
      validate: {
        validator: function (values) {
          return (
            Array.isArray(values) &&
            values.length > 0 &&
            values.length === new Set(values).size &&
            values.length === this.seats
          );
        },
        message:
          "Seat numbers must be unique and match the seat count."
      }
    },

    // ==========================================
    // TOTAL BOOKING AMOUNT
    // ==========================================
    totalFare: {
      type: Number,
      required: true,
      min: 0
    },

    // ==========================================
    // BOOKING STATUS
    // ==========================================
    status: {
      type: String,
      enum: ["confirmed", "cancelled"],
      default: "confirmed",
      required: true
    },

    // ==========================================
    // QR CODE BOARDING VERIFICATION
    // ==========================================
    checkedInAt: {
      type: Date,
      default: null
    },

    checkedInBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

// ==========================================
// DATABASE INDEXES
// ==========================================

// Find a passenger's bookings quickly
bookingSchema.index({
  user: 1,
  createdAt: -1
});

// Prevent duplicate confirmed seat bookings
// Cancelled bookings are excluded.
bookingSchema.index(
  {
    route: 1,
    journeyDate: 1,
    seatNumbers: 1
  },
  {
    unique: true,
    partialFilterExpression: {
      status: "confirmed"
    }
  }
);

// Find checked-in passengers quickly
bookingSchema.index({
  checkedInAt: 1
});

// Find bookings by journey date and status
bookingSchema.index({
  journeyDate: 1,
  status: 1
});

// Find bookings by route and journey date
bookingSchema.index({
  route: 1,
  journeyDate: 1
});

// ==========================================
// EXPORT MODEL
// ==========================================
module.exports = mongoose.model("Booking", bookingSchema);
