const mongoose = require("mongoose");

const reportImageSchema = new mongoose.Schema(
  {
    storageKey: {
      type: String,
      required: true,
      match: /^[a-f0-9]{32}\.(jpg|jpeg|png|webp)$/
    },
    mimeType: {
      type: String,
      required: true,
      enum: ["image/jpeg", "image/png", "image/webp"]
    },
    originalName: {
      type: String,
      trim: true,
      maxlength: 255
    },
    size: {
      type: Number,
      required: true,
      min: 1,
      max: 5 * 1024 * 1024
    }
  },
  { _id: false }
);

const activitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["submitted", "status", "response", "municipality", "scheduled", "completed"],
      required: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);

const responseSchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000
    },
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);

const municipalityMessageSchema = new mongoose.Schema(
  {
    municipality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LocalAuthority",
      required: true
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000
    },
    complaintDetails: {
      type: String,
      trim: true,
      maxlength: 6000,
      default: ""
    },
    deliveryStatus: {
      type: String,
      enum: ["recorded_only"],
      default: "recorded_only",
      required: true
    },
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);

const internalNoteSchema = new mongoose.Schema(
  {
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000
    },
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);

const clearanceAssignmentSchema = new mongoose.Schema(
  {
    scheduledAt: {
      type: Date,
      required: true
    },
    endAt: {
      type: Date,
      required: true
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
      max: 1440,
      default: 60
    },
    scheduledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    workerIds: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker"
    }],
    vehicleIds: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle"
    }],
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    from: {
      type: String,
      enum: ["Reported", "In Progress", "Scheduled for Clearance", "Resolved"],
      default: null
    },
    to: {
      type: String,
      enum: ["Reported", "In Progress", "Scheduled for Clearance", "Resolved"],
      required: true
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    changedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: true }
);

const reportSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    area: {
      type: String,
      required: true,
      trim: true
    },
    landmark: {
      type: String,
      required: true,
      trim: true
    },
    wasteType: {
      type: String,
      required: true
    },
    priority: {
      type: String,
      enum: ["Critical", "High", "Medium", "Low"],
      required: true,
      default: "Medium"
    },
    priorityReasonCode: {
      type: String,
      required: true,
      default: "unclassified"
    },
    description: {
      type: String,
      required: true,
      minlength: 10
    },
    image: {
      storageKey: {
        type: String,
        trim: true
      },
      mimeType: {
        type: String,
        trim: true
      },
      originalName: {
        type: String,
        trim: true
      }
    },
    images: {
      type: [reportImageSchema],
      default: []
    },
    coordinates: {
      latitude: {
        type: Number,
        min: -90,
        max: 90
      },
      longitude: {
        type: Number,
        min: -180,
        max: 180
      }
    },
    municipality: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LocalAuthority",
      default: null
    },
    responses: {
      type: [responseSchema],
      default: []
    },
    municipalityMessages: {
      type: [municipalityMessageSchema],
      default: []
    },
    internalNotes: {
      type: [internalNoteSchema],
      default: []
    },
    activity: {
      type: [activitySchema],
      default: []
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: []
    },
    clearanceSchedule: {
      type: clearanceAssignmentSchema,
      default: undefined
    },
    scheduleHistory: {
      type: [{
        scheduledAt: Date,
        endAt: Date,
        durationMinutes: Number,
        municipality: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "LocalAuthority"
        },
        workerIds: [{
          type: mongoose.Schema.Types.ObjectId,
          ref: "Worker"
        }],
        vehicleIds: [{
          type: mongoose.Schema.Types.ObjectId,
          ref: "Vehicle"
        }],
        scheduledBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User"
        },
        archivedAt: {
          type: Date,
          default: Date.now
        },
        outcome: {
          type: String,
          enum: ["rescheduled", "cancelled", "completed"],
          required: true
        }
      }],
      default: []
    },
    completedAt: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: ["Reported", "In Progress", "Scheduled for Clearance", "Resolved"],
      default: "Reported"
    }
  },
  { timestamps: true }
);

reportSchema.pre("validate", function () {
  const latitude = this.get("coordinates.latitude");
  const longitude = this.get("coordinates.longitude");
  const hasLatitude = latitude !== undefined && latitude !== null;
  const hasLongitude = longitude !== undefined && longitude !== null;

  if (hasLatitude !== hasLongitude) {
    this.invalidate("coordinates", "Latitude and longitude must be provided together.");
  }
});

module.exports = mongoose.model("Report", reportSchema);