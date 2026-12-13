
const Route = require("../models/Route");

// ========================================
// SMART ROUTE RECOMMENDATION
// ========================================

exports.recommendRoutes = async (req, res) => {
  try {
    const { source, destination, preference = "best" } = req.query;

    // Validate source and destination
    if (
      typeof source !== "string" ||
      typeof destination !== "string" ||
      !source.trim() ||
      !destination.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide source and destination."
      });
    }

    if (
      source.trim().length > 100 ||
      destination.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Location names cannot exceed 100 characters."
      });
    }

    if (
      source.trim().toLowerCase() ===
      destination.trim().toLowerCase()
    ) {
      return res.status(400).json({
        success: false,
        message: "Source and destination must be different."
      });
    }

    // Validate preference
    const allowedPreferences = [
      "best",
      "cheapest",
      "fastest"
    ];

    if (!allowedPreferences.includes(preference)) {
      return res.status(400).json({
        success: false,
        message: "Invalid route preference."
      });
    }

    // Escape regular expression characters
    const escapeRegex = (value) =>
      value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const cleanSource = source.trim();
    const cleanDestination = destination.trim();

    // Fetch real active routes
    const routes = await Route.find({
      source: {
        $regex: `^${escapeRegex(cleanSource)}$`,
        $options: "i"
      },
      destination: {
        $regex: `^${escapeRegex(cleanDestination)}$`,
        $options: "i"
      },
      status: "active"
    })
      .populate({
        path: "bus",
        match: { status: "active" },
        select: "busNumber operator busType capacity amenities"
      })
      .limit(50)
      .lean();

    const availableRoutes = routes.filter(
      (route) => route.bus
    );

    if (availableRoutes.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        preference,
        message: "No matching active routes found.",
        recommendations: []
      });
    }

    // Calculate recommendation scores
    const maxFare = Math.max(
      ...availableRoutes.map((r) => r.fare)
    );

    const minFare = Math.min(
      ...availableRoutes.map((r) => r.fare)
    );

    const maxDuration = Math.max(
      ...availableRoutes.map((r) => r.duration)
    );

    const minDuration = Math.min(
      ...availableRoutes.map((r) => r.duration)
    );

    const normalize = (value, min, max) => {
      if (max === min) return 0;

      return (value - min) / (max - min);
    };

    const recommendations = availableRoutes.map((route) => {
      const fareScore = normalize(
        route.fare,
        minFare,
        maxFare
      );

      const durationScore = normalize(
        route.duration,
        minDuration,
        maxDuration
      );

      let score;

      if (preference === "cheapest") {
        score = (1 - fareScore) * 100;
      } else if (preference === "fastest") {
        score = (1 - durationScore) * 100;
      } else {
        score = (
          (1 - fareScore) * 50 +
          (1 - durationScore) * 50
        );
      }

      return {
        ...route,
        recommendationScore: Number(score.toFixed(2)),
        recommendationReason:
          preference === "cheapest"
            ? "Recommended based on lowest fare."
            : preference === "fastest"
              ? "Recommended based on shortest journey duration."
              : "Balanced recommendation based on fare and journey duration."
      };
    });

    // Sort recommendations
    recommendations.sort((a, b) => {
      if (
        b.recommendationScore !== a.recommendationScore
      ) {
        return b.recommendationScore - a.recommendationScore;
      }

      return a.fare - b.fare;
    });

    return res.status(200).json({
      success: true,
      count: recommendations.length,
      preference,
      message: "Smart route recommendations generated successfully.",
      recommendations
    });

  } catch (error) {
    console.error("Route recommendation error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate route recommendations."
    });
  }
};
