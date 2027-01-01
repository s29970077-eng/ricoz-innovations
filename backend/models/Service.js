const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    name: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      default: "",
      trim: true
    },

    // Existing operational fields — retained for booking compatibility.
    rate: {
      type: Number,
      required: true,
      min: 0
    },

    unit: {
      type: String,
      enum: ["kg", "quintal", "batch"],
      default: "kg"
    },

    // Commercial pricing approval workflow.
    pricingApprovalStatus: {
      type: String,
      enum: ["unverified", "pending", "approved", "rejected"],
      default: "unverified"
    },

    proposedRate: {
      type: Number,
      min: 0,
      default: null
    },

    proposedUnit: {
      type: String,
      enum: ["kg", "quintal", "batch"],
      default: null
    },

    proposalSubmittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    proposalSubmittedAt: {
      type: Date,
      default: null
    },

    approvedRate: {
      type: Number,
      min: 0,
      default: null
    },

    approvedUnit: {
      type: String,
      enum: ["kg", "quintal", "batch"],
      default: null
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    approvedAt: {
      type: Date,
      default: null
    },

    rateLocked: {
      type: Boolean,
      default: false
    },

    pricingRejectionReason: {
      type: String,
      default: "",
      trim: true
    },

    status: {
      type: String,
      enum: ["Active", "Upcoming", "Inactive"],
      default: "Active"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Service", serviceSchema);