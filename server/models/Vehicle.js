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

const vehicleSchema = new mongoose.Schema(
  {
    registrationNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      unique: true,
      maxlength: 30
    },
    type: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    capacity: {
      type: Number,
      required: true,
      min: 0.1
    },
    capacityUnit: {
      type: String,
      trim: true,
      maxlength: 24,
      default: "tonnes"
    },
    municipality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LocalAuthority",
      required: true
    },
    availability: {
      type: String,
      enum: ["Available", "Unavailable", "Maintenance"],
      default: "Available"
    },
    assignments: {
      type: [assignmentSchema],
      default: []
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Vehicle", vehicleSchema);
