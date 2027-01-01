const mongoose = require("mongoose");

const jobOpeningSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/
    },
    department: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ""
    },
    location: {
      type: String,
      trim: true,
      maxlength: 160,
      default: "Bengaluru, India"
    },
    employmentType: {
      type: String,
      enum: ["Full-time", "Part-time", "Internship", "Contract"],
      default: "Full-time"
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 15000
    },
    requirements: {
      type: [String],
      default: []
    },
    applicationDeadline: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: ["draft", "open", "closed"],
      default: "draft",
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

jobOpeningSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("JobOpening", jobOpeningSchema);
