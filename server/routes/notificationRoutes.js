const express = require("express");
const {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationRead
} = require("../controllers/notificationController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);
router.get("/", getNotifications);
router.get("/unread-count", getUnreadNotificationCount);
router.patch("/:id/read", markNotificationRead);

module.exports = router;
