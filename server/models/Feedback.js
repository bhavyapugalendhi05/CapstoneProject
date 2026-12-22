const mongoose = require("mongoose");
const { feedbackCategories } = require("../utils/feedbackValidation");

const feedbackSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: Number.isInteger
    },
    category: {
      type: String,
      required: true,
      enum: feedbackCategories
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000
    },
    response: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: ""
    },
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    respondedAt: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: ["Pending", "Reviewed", "Responded"],
      default: "Pending",
      required: true
    }
  },
  { timestamps: true }
);

feedbackSchema.index({ user: 1, createdAt: -1 });
feedbackSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Feedback", feedbackSchema);
