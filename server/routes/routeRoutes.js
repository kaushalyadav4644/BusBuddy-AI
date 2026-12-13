
const express = require("express");
const router = express.Router();

const {
  createRoute,
  searchRoutes,
  getAllRoutes,
  updateRoute,
  deleteRoute
} = require("../controllers/routeController");

const {
  recommendRoutes
} = require("../controllers/routeRecommendationController");

const {
  protect,
  adminOnly
} = require("../middleware/authMiddleware");

const routeSearchLimiter = require("../middleware/routeSearchRateLimit");

// ========================================
// PUBLIC ROUTES
// ========================================

// Standard route search
router.get(
  "/search",
  routeSearchLimiter,
  searchRoutes
);

// Smart route recommendations
router.get(
  "/recommend",
  routeSearchLimiter,
  recommendRoutes
);

// ========================================
// ADMIN-ONLY ROUTES
// ========================================

router.use(protect, adminOnly);

router.post("/", createRoute);

router.get("/", getAllRoutes);

router.put("/:id", updateRoute);

router.delete("/:id", deleteRoute);

module.exports = router;
