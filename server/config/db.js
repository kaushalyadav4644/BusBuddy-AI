
const mongoose = require("mongoose");
const Booking = require("../models/Booking");

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI;

    // Check whether MongoDB URL exists
    if (!mongoURI) {
      throw new Error(
        "MONGODB_URI is missing in the server .env file"
      );
    }

    // Connect to MongoDB
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    console.log("MongoDB connected successfully!");
    console.log("Database:", mongoose.connection.name);

    // Ensure Booking indexes exist in MongoDB
    await Booking.init();

    console.log("Booking indexes initialized successfully!");

  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

// Handle database connection events
mongoose.connection.on("disconnected", () => {
  console.warn("MongoDB disconnected!");
});

mongoose.connection.on("reconnected", () => {
  console.log("MongoDB reconnected successfully!");
});

mongoose.connection.on("error", (error) => {
  console.error("MongoDB error:", error.message);
});

module.exports = connectDB;
