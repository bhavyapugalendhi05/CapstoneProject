const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema(
  {
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Report",
      required: true
    },
    startAt: {
      type: Date,
      required: true
    },
    endAt: {
      type: Date,
      required: true
    }
  },
  { _id: false }
);

const workerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    employeeId: {
      type: String,
      trim: true
    },
    role: {
      type: String,
      trim: true,
      maxlength: 100,
      default: ""
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 40,
      default: ""
    },
    municipality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LocalAuthority",
      required: true
    },
    availability: {
      type: String,
      enum: ["Available", "On Duty", "Unavailable"],
      default: "Available"
    },
    assignments: {
      type: [assignmentSchema],
      default: []
    }
  },
  { timestamps: true }
);

workerSchema.index(
  { municipality: 1, employeeId: 1 },
  {
    unique: true,
    partialFilterExpression: { employeeId: { $type: "string" } }
  }
);

module.exports = mongoose.model("Worker", workerSchema);
