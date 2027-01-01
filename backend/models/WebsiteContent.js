const mongoose = require("mongoose");

const websiteContentSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        "page",
        "blog",
        "career",
        "client",
        "testimonial",
        "faq",
        "site-settings"
      ],
      trim: true
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    excerpt: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000
    },
    content: {
      type: mongoose.Schema.Types.Mixed,
      default: ""
    },
    sections: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    status: {
      type: String,
      enum: ["draft", "published"],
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
    },
    publishedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    minimize: false
  }
);

websiteContentSchema.index({ type: 1, status: 1, updatedAt: -1 });

module.exports = mongoose.model("WebsiteContent", websiteContentSchema);
