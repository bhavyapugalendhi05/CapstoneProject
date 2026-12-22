const express = require("express");
const router = express.Router();

const {
  searchAuthority,
  getAuthoritiesForAdmin,
  updateAuthority
} = require("../controllers/localAuthorityController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// Search local authorities
router.get("/search", searchAuthority);
router.get("/admin", protect, adminOnly, getAuthoritiesForAdmin);
router.put("/admin/:id", protect, adminOnly, updateAuthority);

module.exports = router;