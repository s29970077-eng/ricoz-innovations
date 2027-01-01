
const express = require("express");
const mongoose = require("mongoose");
const { rateLimit } = require("express-rate-limit");

const JobOpening = require("../models/JobOpening");
const JobApplication = require("../models/JobApplication");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

const staffCMS = [
  protect,
  moduleAccess("websiteCMS"),
  permissionForRequest("websiteCMS")
];

const applicationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many applications submitted. Please try again after 15 minutes."
  }
});

const APPLICATION_STATUSES = [
  "received",
  "reviewing",
  "shortlisted",
  "rejected",
  "hired"
];

const EMPLOYMENT_TYPES = [
  "Full-time",
  "Part-time",
  "Internship",
  "Contract"
];

const JOB_STATUSES = ["draft", "open", "closed"];

function slugify(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function validSlug(value) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseDeadline(value) {
  if (value === undefined || value === null || value === "") {
    return { valid: true, value: null };
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return { valid: false, value: null };
  }

  return { valid: true, value: date };
}

function validateRequirements(value) {
  if (value === undefined) {
    return { valid: true, value: [] };
  }

  if (
    !Array.isArray(value) ||
    value.length > 30 ||
    value.some(
      item =>
        typeof item !== "string" ||
        item.trim().length > 500
    )
  ) {
    return { valid: false, value: [] };
  }

  return {
    valid: true,
    value: value.map(item => item.trim()).filter(Boolean)
  };
}

function sendError(res, error) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A record with this value already exists."
    });
  }

  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  console.error("Careers API error:", error);

  return res.status(500).json({
    success: false,
    message: "An unexpected server error occurred."
  });
}

// =====================================
// PUBLIC: LIST OPEN JOBS
// =====================================

router.get("/jobs", async (req, res) => {
  try {
    const jobs = await JobOpening.find({
      status: "open",
      $or: [
        { applicationDeadline: null },
        { applicationDeadline: { $exists: false } },
        { applicationDeadline: { $gte: new Date() } }
      ]
    })
      .select(
        "title slug department location employmentType description requirements applicationDeadline createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: jobs.length,
      jobs
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// =====================================
// PUBLIC: SUBMIT JOB APPLICATION
// =====================================

router.post(
  "/jobs/:jobId/applications",
  applicationLimiter,
  async (req, res) => {
    try {
      const { jobId } = req.params;

      if (!mongoose.isValidObjectId(jobId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid job reference."
        });
      }

      const job = await JobOpening.findOne({
        _id: jobId,
        status: "open",
        $or: [
          { applicationDeadline: null },
          { applicationDeadline: { $exists: false } },
          { applicationDeadline: { $gte: new Date() } }
        ]
      }).select("_id");

      if (!job) {
        return res.status(404).json({
          success: false,
          message: "This job is no longer accepting applications."
        });
      }

      const fullName = String(req.body.fullName || "").trim();
      const email = String(req.body.email || "").trim().toLowerCase();
      const phone = String(req.body.phone || "").trim();
      const location = String(req.body.location || "").trim();
      const coverLetter = String(req.body.coverLetter || "").trim();

      if (fullName.length < 2 || fullName.length > 120) {
        return res.status(400).json({
          success: false,
          message: "Please enter a name between 2 and 120 characters."
        });
      }

      if (email.length > 254 || !validEmail(email)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid email address."
        });
      }

      if (!/^[0-9+\-()\s]{7,25}$/.test(phone)) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid phone number."
        });
      }

      if (location.length > 160 || coverLetter.length > 5000) {
        return res.status(400).json({
          success: false,
          message: "One or more application fields exceed the allowed length."
        });
      }

      const application = await JobApplication.create({
        job: job._id,
        fullName,
        email,
        phone,
        location,
        coverLetter
      });

      return res.status(201).json({
        success: true,
        message: "Your application has been submitted successfully.",
        reference: String(application._id)
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "You have already applied for this position using this email address."
        });
      }

      return sendError(res, error);
    }
  }
);

// =====================================
// STAFF / ADMIN: MANAGE JOB OPENINGS
// =====================================

router.get("/jobs/manage", ...staffCMS, async (req, res) => {
  try {
    const jobs = await JobOpening.find()
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: jobs.length,
      jobs
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// =====================================
// CREATE JOB OPENING
// =====================================

router.post("/jobs", ...staffCMS, async (req, res) => {
  try {
    const title = String(req.body.title || "").trim();
    const description = String(req.body.description || "").trim();
    const slug = slugify(req.body.slug || title);
    const status = req.body.status || "draft";
    const employmentType = req.body.employmentType || "Full-time";
    const department = String(req.body.department || "").trim();
    const location = String(req.body.location || "").trim();

    if (!title || title.length > 200) {
      return res.status(400).json({
        success: false,
        message: "Job title must be between 1 and 200 characters."
      });
    }

    if (!description || description.length > 15000) {
      return res.status(400).json({
        success: false,
        message: "Job description must be between 1 and 15000 characters."
      });
    }

    if (!validSlug(slug)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid job slug."
      });
    }

    if (!JOB_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job status."
      });
    }

    if (!EMPLOYMENT_TYPES.includes(employmentType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid employment type."
      });
    }

    if (department.length > 120 || location.length > 160) {
      return res.status(400).json({
        success: false,
        message: "Department or location exceeds the allowed length."
      });
    }

    const requirementsResult = validateRequirements(req.body.requirements);

    if (!requirementsResult.valid) {
      return res.status(400).json({
        success: false,
        message: "Please check the job requirements."
      });
    }

    const deadlineResult = parseDeadline(req.body.applicationDeadline);

    if (!deadlineResult.valid) {
      return res.status(400).json({
        success: false,
        message: "Invalid application deadline."
      });
    }

    const job = await JobOpening.create({
      title,
      slug,
      department,
      location: location || "Bengaluru, India",
      employmentType,
      description,
      requirements: requirementsResult.value,
      applicationDeadline: deadlineResult.value,
      status,
      createdBy: req.user._id,
      updatedBy: req.user._id
    });

    return res.status(201).json({
      success: true,
      message: "Job opening created successfully.",
      job
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// =====================================
// UPDATE JOB OPENING
// =====================================

router.patch("/jobs/:id", ...staffCMS, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID."
      });
    }

    const allowedFields = [
      "title",
      "slug",
      "department",
      "location",
      "employmentType",
      "description",
      "requirements",
      "applicationDeadline",
      "status"
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one field to update."
      });
    }

    if (updates.title !== undefined) {
      updates.title = String(updates.title).trim();

      if (!updates.title || updates.title.length > 200) {
        return res.status(400).json({
          success: false,
          message: "Job title must be between 1 and 200 characters."
        });
      }
    }

    if (updates.description !== undefined) {
      updates.description = String(updates.description).trim();

      if (!updates.description || updates.description.length > 15000) {
        return res.status(400).json({
          success: false,
          message: "Job description must be between 1 and 15000 characters."
        });
      }
    }

    if (updates.slug !== undefined) {
      updates.slug = slugify(updates.slug);

      if (!validSlug(updates.slug)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid job slug."
        });
      }
    }

    if (updates.department !== undefined) {
      updates.department = String(updates.department).trim();

      if (updates.department.length > 120) {
        return res.status(400).json({
          success: false,
          message: "Department cannot exceed 120 characters."
        });
      }
    }

    if (updates.location !== undefined) {
      updates.location = String(updates.location).trim();

      if (updates.location.length > 160) {
        return res.status(400).json({
          success: false,
          message: "Location cannot exceed 160 characters."
        });
      }
    }

    if (
      updates.status !== undefined &&
      !JOB_STATUSES.includes(updates.status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid job status."
      });
    }

    if (
      updates.employmentType !== undefined &&
      !EMPLOYMENT_TYPES.includes(updates.employmentType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid employment type."
      });
    }

    if (updates.requirements !== undefined) {
      const requirementsResult = validateRequirements(updates.requirements);

      if (!requirementsResult.valid) {
        return res.status(400).json({
          success: false,
          message: "Invalid job requirements."
        });
      }

      updates.requirements = requirementsResult.value;
    }

    if (updates.applicationDeadline !== undefined) {
      const deadlineResult = parseDeadline(updates.applicationDeadline);

      if (!deadlineResult.valid) {
        return res.status(400).json({
          success: false,
          message: "Invalid application deadline."
        });
      }

      updates.applicationDeadline = deadlineResult.value;
    }

    updates.updatedBy = req.user._id;

    const job = await JobOpening.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job opening not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Job opening updated successfully.",
      job
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// =====================================
// DELETE JOB OPENING
// =====================================

router.delete("/jobs/:id", ...staffCMS, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid job ID."
      });
    }

    const applicationCount = await JobApplication.countDocuments({
      job: req.params.id
    });

    if (applicationCount > 0) {
      return res.status(409).json({
        success: false,
        message: "This job has applications. Close it instead of deleting it."
      });
    }

    const job = await JobOpening.findByIdAndDelete(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job opening not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Job opening deleted successfully."
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// =====================================
// STAFF / ADMIN: REVIEW APPLICATIONS
// =====================================

router.get("/applications", ...staffCMS, async (req, res) => {
  try {
    const filter = {};

    if (req.query.status) {
      if (!APPLICATION_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid application status."
        });
      }

      filter.status = req.query.status;
    }

    if (req.query.job) {
      if (!mongoose.isValidObjectId(req.query.job)) {
        return res.status(400).json({
          success: false,
          message: "Invalid job filter."
        });
      }

      filter.job = req.query.job;
    }

    const applications = await JobApplication.find(filter)
      .select("-__v")
      .populate("job", "title slug department")
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: applications.length,
      applications
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// =====================================
// VIEW INDIVIDUAL APPLICATION
// =====================================

router.get("/applications/:id", ...staffCMS, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID."
      });
    }

    const application = await JobApplication.findById(req.params.id)
      .populate("job", "title slug department")
      .populate("reviewedBy", "name email")
      .lean();

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found."
      });
    }

    return res.status(200).json({
      success: true,
      application
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// =====================================
// UPDATE APPLICATION STATUS
// =====================================

router.patch("/applications/:id/status", ...staffCMS, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID."
      });
    }

    const { status } = req.body;

    if (!APPLICATION_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid application status."
      });
    }

    const updates = {
      status,
      reviewedBy: req.user._id,
      reviewedAt: new Date()
    };

    if (req.body.internalNotes !== undefined) {
      const notes = String(req.body.internalNotes).trim();

      if (notes.length > 5000) {
        return res.status(400).json({
          success: false,
          message: "Internal notes cannot exceed 5000 characters."
        });
      }

      updates.internalNotes = notes;
    }

    const application = await JobApplication.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    )
      .populate("job", "title slug department");

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Application status updated successfully.",
      application
    });
  } catch (error) {
    return sendError(res, error);
  }
});

module.exports = router;
