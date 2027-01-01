const express = require("express");
const mongoose = require("mongoose");
const WebsiteContent = require("../models/WebsiteContent");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

const ALLOWED_TYPES = [
  "page",
  "blog",
  "career",
  "client",
  "testimonial",
  "faq",
  "site-settings"
];

const ALLOWED_STATUSES = ["draft", "published"];

const cleanSlug = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const sendError = (res, error) => {
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A CMS record with this slug already exists."
    });
  }

  if (error?.name === "ValidationError" || error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  console.error("Website CMS error:", error);

  return res.status(500).json({
    success: false,
    message: "Unable to complete the website CMS request."
  });
};

// PUBLIC: Only published records are returned.
router.get("/public", async (req, res) => {
  try {
    const filter = { status: "published" };

    if (req.query.type) {
      if (!ALLOWED_TYPES.includes(req.query.type)) {
        return res.status(400).json({
          success: false,
          message: "Invalid CMS content type."
        });
      }

      filter.type = req.query.type;
    }

    if (req.query.slug) {
      filter.slug = cleanSlug(req.query.slug);
    }

    const records = await WebsiteContent.find(filter)
      .select("type slug title excerpt content sections publishedAt")
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: records.length,
      records
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// All management endpoints require an authenticated user
// assigned to Website CMS with the appropriate action permission.
router.use(protect, moduleAccess("websiteCMS"), permissionForRequest("websiteCMS"));

// CMS MANAGEMENT: List records, including drafts.
router.get("/", async (req, res) => {
  try {
    const filter = {};

    if (req.query.type) {
      if (!ALLOWED_TYPES.includes(req.query.type)) {
        return res.status(400).json({
          success: false,
          message: "Invalid CMS content type."
        });
      }
      filter.type = req.query.type;
    }

    if (req.query.status) {
      if (!ALLOWED_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid CMS status."
        });
      }
      filter.status = req.query.status;
    }

    const records = await WebsiteContent.find(filter)
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: records.length,
      records
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// CREATE
router.post("/", async (req, res) => {
  try {
    const {
      type,
      slug,
      title,
      excerpt,
      content,
      sections,
      metadata,
      status
    } = req.body || {};

    if (!ALLOWED_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "A valid CMS content type is required."
      });
    }

    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "A title is required."
      });
    }

    if (status && !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid CMS status."
      });
    }

    const record = await WebsiteContent.create({
      type,
      slug: cleanSlug(slug || title),
      title: title.trim(),
      excerpt,
      content,
      sections,
      metadata,
      status: status || "draft",
      createdBy: req.user._id,
      updatedBy: req.user._id,
      publishedAt: status === "published" ? new Date() : null
    });

    return res.status(201).json({
      success: true,
      message: "CMS content created.",
      record
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// UPDATE
router.put("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid CMS record ID."
      });
    }

    const allowedFields = [
      "type",
      "slug",
      "title",
      "excerpt",
      "content",
      "sections",
      "metadata",
      "status"
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, field)) {
        updates[field] = req.body[field];
      }
    }

    if (updates.type && !ALLOWED_TYPES.includes(updates.type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid CMS content type."
      });
    }

    if (updates.status && !ALLOWED_STATUSES.includes(updates.status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid CMS status."
      });
    }

    if (updates.slug !== undefined) {
      updates.slug = cleanSlug(updates.slug);
    }

    if (updates.title !== undefined) {
      if (typeof updates.title !== "string" || !updates.title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Title cannot be empty."
        });
      }
      updates.title = updates.title.trim();
    }

    updates.updatedBy = req.user._id;

    if (updates.status === "published") {
      updates.publishedAt = new Date();
    } else if (updates.status === "draft") {
      updates.publishedAt = null;
    }

    const record = await WebsiteContent.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "CMS record not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "CMS content updated.",
      record
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// DELETE
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid CMS record ID."
      });
    }

    const record = await WebsiteContent.findByIdAndDelete(req.params.id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "CMS record not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "CMS content deleted."
    });
  } catch (error) {
    return sendError(res, error);
  }
});

module.exports = router;

