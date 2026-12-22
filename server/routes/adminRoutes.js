const express = require("express");
const router = express.Router();

const {
  protect,
  adminOnly
} = require("../middleware/authMiddleware");

// Admin dashboard access
router.get("/dashboard", protect, adminOnly, (req, res) => {
  res.status(200).json({
    message: "Welcome to the EcoTrack Admin Dashboard!",
    admin: {
      name: req.user.name,
      email: req.user.email,
      role: req.user.role
    }
  });
});

module.exports = router;