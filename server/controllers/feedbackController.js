const mongoose = require("mongoose");
const Feedback = require("../models/Feedback");
const Notification = require("../models/Notification");
const { sendErrorResponse } = require("../utils/errorResponse");
const { validateFeedbackInput } = require("../utils/feedbackValidation");

const submitFeedback = async (req, res) => {
  const body = req.body || {};
  const rating = body.rating;
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  const validationError = validateFeedbackInput(rating, category, message);
  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

  try {
    const feedback = await Feedback.create({
      user: req.user._id,
      rating,
      category,
      message
    });

    return res.status(201).json({
      message: "Feedback submitted successfully.",
      feedback
    });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to submit feedback.");
  }
};

const getMyFeedback = async (req, res) => {
  try {
    const feedback = await Feedback.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json(feedback);
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to fetch your feedback.");
  }
};

const getAllFeedback = async (req, res) => {
  try {
    await Feedback.updateMany(
      { status: "Pending" },
      { $set: { status: "Reviewed" } }
    );
    const feedback = await Feedback.find()
      .populate("user", "name")
      .sort({ createdAt: -1 });

    return res.status(200).json(feedback);
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to fetch all feedback.");
  }
};

const respondToFeedback = async (req, res) => {
  const { id } = req.params;
  const response =
    typeof req.body?.response === "string" ? req.body.response.trim() : "";

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid feedback ID." });
  }
  if (!response || response.length > 2000) {
    return res.status(400).json({
      message: "Response must contain between 1 and 2000 characters."
    });
  }

  try {
    const feedback = await Feedback.findById(id);
    if (!feedback) {
      return res.status(404).json({ message: "Feedback not found." });
    }

    feedback.response = response;
    feedback.respondedBy = req.user._id;
    feedback.respondedAt = new Date();
    feedback.status = "Responded";
    await feedback.save();

    await Notification.create({
      user: feedback.user,
      feedback: feedback._id,
      type: "feedback_response",
      message: "An admin has responded to your feedback."
    });

    return res.status(200).json({
      message: "Feedback response sent to the user.",
      feedback
    });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to save feedback response.");
  }
};

module.exports = {
  submitFeedback,
  getMyFeedback,
  getAllFeedback,
  respondToFeedback
};
