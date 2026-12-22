const mongoose = require("mongoose");

const localAuthoritySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    type: {
      type: String,
      enum: [
        "Corporation",
        "Municipality",
        "Town Panchayat",
        "Village Panchayat"
      ],
      required: true
    },

    district: {
      type: String,
      required: true
    },

    state: {
      type: String,
      default: "Tamil Nadu"
    },

    officeAddress: {
      type: String,
      required: true
    },
    officeLatitude: {
      type: Number,
      min: -90,
      max: 90,
      default: null
    },
    officeLongitude: {
      type: Number,
      min: -180,
      max: 180,
      default: null
    },

    phone: {
      type: String,
      default: ""
    },

    email: {
      type: String,
      default: ""
    },

    headOfficerName: {
      type: String,
      default: ""
    },
    headOfficerDesignation: {
  type: String,
  default: ""
},

    coveredAreas: {
      type: [String],
      default: []
    },

    verified: {
      type: Boolean,
      default: false
    },
    verificationSource: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ""
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    lastVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  { timestamps: true }
);

localAuthoritySchema.path("officeLongitude").validate(function (longitude) {
  const hasLatitude = this.officeLatitude !== null && this.officeLatitude !== undefined;
  const hasLongitude = longitude !== null && longitude !== undefined;
  return hasLatitude === hasLongitude;
}, "Office latitude and longitude must be provided together.");

module.exports = mongoose.model(
  "LocalAuthority",
  localAuthoritySchema
);