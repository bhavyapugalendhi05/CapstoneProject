const express = require("express");
const {
  submitFeedback,
  getMyFeedback,
  getAllFeedback,
  respondToFeedback
} = require("../controllers/feedbackController");
const { protect, adminOnly } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);
router.post("/", submitFeedback);
router.get("/mine", getMyFeedback);
router.get("/admin/all", adminOnly, getAllFeedback);
router.patch("/admin/:id/response", adminOnly, respondToFeedback);

module.exports = router;
