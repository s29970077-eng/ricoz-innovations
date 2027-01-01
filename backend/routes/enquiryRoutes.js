const express = require("express");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");

const WebsiteEnquiry = require("../models/WebsiteEnquiry");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many enquiries submitted. Please try again after 15 minutes."
  }
});

const STATUSES = ["new", "in-progress", "resolved", "closed"];

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function sendError(res, error) {
  if (error?.name === "ValidationError" || error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  console.error("Website enquiry error:", error);

  return res.status(500).json({
    success: false,
    message: "Unable to complete the enquiry request."
  });
}

// PUBLIC: Submit a Contact Us enquiry.
router.post("/", enquiryLimiter, async (req, res) => {
  try {
    const fullName = typeof req.body.fullName === "string"
      ? req.body.fullName.trim()
      : "";

    const email = typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";

    const phone = typeof req.body.phone === "string"
      ? req.body.phone.trim()
      : "";

    const subject = typeof req.body.subject === "string"
      ? req.body.subject.trim()
      : "";

    const message = typeof req.body.message === "string"
      ? req.body.message.trim()
      : "";

    if (fullName.length < 2 || fullName.length > 120) {
      return res.status(400).json({
        success: false,
        message: "Name must contain between 2 and 120 characters."
      });
    }

    if (email.length > 254 || !validEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address."
      });
    }

    if (phone.length > 25) {
      return res.status(400).json({
        success: false,
        message: "Phone number cannot exceed 25 characters."
      });
    }

    if (subject.length < 3 || subject.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Subject must contain between 3 and 150 characters."
      });
    }

    if (message.length < 10 || message.length > 3000) {
      return res.status(400).json({
        success: false,
        message: "Message must contain between 10 and 3000 characters."
      });
    }

    const enquiry = await WebsiteEnquiry.create({
      fullName,
      email,
      phone,
      subject,
      message
    });

    return res.status(201).json({
      success: true,
      message: "Your enquiry has been submitted successfully.",
      enquiryId: enquiry._id
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// All management endpoints require Website CMS access.
router.use(
  protect,
  moduleAccess("websiteCMS"),
  permissionForRequest("websiteCMS")
);

// ADMIN / AUTHORIZED STAFF: List enquiries.
router.get("/", async (req, res) => {
  try {
    const filter = {};

    if (req.query.status) {
      if (!STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid enquiry status."
        });
      }

      filter.status = req.query.status;
    }

    const enquiries = await WebsiteEnquiry.find(filter)
      .select("-__v")
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: enquiries.length,
      enquiries
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// ADMIN / AUTHORIZED STAFF: View an enquiry.
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry ID."
      });
    }

    const enquiry = await WebsiteEnquiry.findById(req.params.id)
      .populate("reviewedBy", "name email")
      .lean();

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found."
      });
    }

    return res.status(200).json({
      success: true,
      enquiry
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// ADMIN / AUTHORIZED STAFF: Update enquiry status and internal notes.
router.patch("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry ID."
      });
    }

    const updates = {};
    const allowedFields = ["status", "internalNotes"];

    for (const key of Object.keys(req.body)) {
      if (!allowedFields.includes(key)) {
        return res.status(400).json({
          success: false,
          message: `Field '${key}' cannot be updated.`
        });
      }
    }

    if (Object.prototype.hasOwnProperty.call(req.body, "status")) {
      if (!STATUSES.includes(req.body.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid enquiry status."
        });
      }

      updates.status = req.body.status;
    }

    if (Object.prototype.hasOwnProperty.call(req.body, "internalNotes")) {
      if (
        typeof req.body.internalNotes !== "string" ||
        req.body.internalNotes.length > 3000
      ) {
        return res.status(400).json({
          success: false,
          message: "Internal notes cannot exceed 3000 characters."
        });
      }

      updates.internalNotes = req.body.internalNotes.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid enquiry updates supplied."
      });
    }

    updates.reviewedBy = req.user._id;
    updates.reviewedAt = new Date();

    const enquiry = await WebsiteEnquiry.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("reviewedBy", "name email");

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Enquiry updated successfully.",
      enquiry
    });
  } catch (error) {
    return sendError(res, error);
  }
});

module.exports = router;
