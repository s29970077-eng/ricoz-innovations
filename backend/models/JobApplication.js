const mongoose = require("mongoose");

const jobApplicationSchema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JobOpening",
      required: true,
      index: true
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 25
    },
    location: {
      type: String,
      trim: true,
      maxlength: 160,
      default: ""
    },
    coverLetter: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: ""
    },
    status: {
      type: String,
      enum: ["received", "reviewing", "shortlisted", "rejected", "hired"],
      default: "received",
      index: true
    },
    internalNotes: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: ""
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

jobApplicationSchema.index(
  { job: 1, email: 1 },
  { unique: true }
);

jobApplicationSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("JobApplication", jobApplicationSchema);
