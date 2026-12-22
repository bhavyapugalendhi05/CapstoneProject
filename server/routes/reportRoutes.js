const express = require("express");
const router = express.Router();

const {
  createReport,
  addMunicipalityMessage,
  getMyReports,
  getAllReports,
  getReportImage,
  addAdminResponse,
  addInternalNote,
  scheduleClearance,
  setReportMunicipality,
  updateReportStatus
} = require("../controllers/reportController");
const {
  protect,
  adminOnly
} = require("../middleware/authMiddleware");
const { parseReportImages } = require("../middleware/reportImageUpload");

// Submit a new waste report
router.post("/", protect, parseReportImages, createReport);

// Serve only images attached to a report the authenticated user may access.
router.get("/:id/images/:storageKey", protect, getReportImage);

// Get reports for the logged-in user
router.get("/my-reports", protect, getMyReports);

// Get all reports for Admin Dashboard
router.get("/admin/all", protect, adminOnly, getAllReports);
// Update waste report status (Admin only)
router.put("/admin/:id/status", protect, adminOnly, updateReportStatus);
router.post("/admin/:id/responses", protect, adminOnly, addAdminResponse);
router.post("/admin/:id/notes", protect, adminOnly, addInternalNote);
router.put("/admin/:id/municipality", protect, adminOnly, setReportMunicipality);
router.post("/admin/:id/municipality-messages", protect, adminOnly, addMunicipalityMessage);
router.put("/admin/:id/schedule", protect, adminOnly, scheduleClearance);

module.exports = router;