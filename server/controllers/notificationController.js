const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const { sendErrorResponse } = require("../utils/errorResponse");

const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ user: req.user._id })
      .select("report feedback message type isRead createdAt")
      .populate("report", "wasteType area landmark")
      .populate("feedback", "category rating")
      .sort({ createdAt: -1 });

    return res.status(200).json(notifications);
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to fetch notifications.");
  }
};

const getUnreadNotificationCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      user: req.user._id,
      isRead: false
    });

    return res.status(200).json({ count });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to fetch unread notifications.");
  }
};

const markNotificationRead = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid notification ID." });
  }

  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: { isRead: true } },
      { new: true, runValidators: true }
    ).select("report feedback message type isRead createdAt");

    if (!notification) {
      return res.status(404).json({ message: "Notification not found." });
    }

    return res.status(200).json(notification);
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to mark notification as read.");
  }
};

module.exports = {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationRead
};
