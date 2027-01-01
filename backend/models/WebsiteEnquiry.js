const mongoose = require("mongoose");

const websiteEnquirySchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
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
      trim: true,
      maxlength: 25,
      default: ""
    },

    subject: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 150
    },

    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 3000
    },

    status: {
      type: String,
      enum: ["new", "in-progress", "resolved", "closed"],
      default: "new",
      index: true
    },

    internalNotes: {
      type: String,
      trim: true,
      maxlength: 3000,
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

websiteEnquirySchema.index({ status: 1, createdAt: -1 });
websiteEnquirySchema.index({ email: 1, createdAt: -1 });

module.exports = mongoose.model("WebsiteEnquiry", websiteEnquirySchema);
