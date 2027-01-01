
const express = require("express");
const mongoose = require("mongoose");

const ProcessingJob = require("../models/ProcessingJob");
const Booking = require("../models/Booking");
const Farmer = require("../models/Farmer");
const Unit = require("../models/Unit");
const User = require("../models/User");
const {
  createCustomerNotification
} = require("../notificationService");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

const allowedStatuses = [
  "Pending",
  "In Progress",
  "Completed",
  "Cancelled"
];

const allowedUnits = ["kg", "quintal", "batch"];

const allowedServices = [
  "Cleaning",
  "Grading",
  "Dehydration",
  "Cold Press Oil Extraction"
];

const allowedStatusTransitions = {
  Pending: ["In Progress", "Cancelled"],
  "In Progress": ["Completed", "Cancelled"],
  Completed: [],
  Cancelled: []
};

router.use(protect);
router.use(moduleAccess("processing"));

function createError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validateStatusTransition(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) return;

  const allowed = allowedStatusTransitions[currentStatus] || [];

  if (!allowed.includes(nextStatus)) {
    throw createError(
      `Processing status cannot change from ${currentStatus} to ${nextStatus}`,
      409
    );
  }
}

function validateText(value, fieldName, required = false) {
  if (value === undefined || value === null) {
    if (required) {
      throw createError(`${fieldName} is required`);
    }

    return value;
  }

  if (typeof value !== "string") {
    throw createError(`${fieldName} must be text`);
  }

  const trimmed = value.trim();

  if (required && !trimmed) {
    throw createError(`${fieldName} is required`);
  }

  return trimmed;
}

function validateQuantity(value, fieldName) {
  if (
    value === undefined ||
    value === null ||
    value === "" ||
    typeof value === "boolean" ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  ) {
    throw createError(
      `${fieldName} must be a valid non-negative number`
    );
  }

  return Number(value);
}

function validateQuantityUnit(value) {
  if (!allowedUnits.includes(value)) {
    throw createError(
      "Quantity unit must be kg, quintal or batch"
    );
  }

  return value;
}

function validateDate(value, fieldName) {
  if (value === undefined || value === null || value === "") {
    throw createError(`${fieldName} is required`);
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw createError(`${fieldName} must be a valid date`);
  }

  return date;
}

async function validateBooking(bookingId) {
  if (!bookingId) return null;

  if (!mongoose.isValidObjectId(bookingId)) {
    throw createError("Invalid booking ID");
  }

  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw createError("Linked booking not found", 404);
  }

  return booking;
}

// Send processing notifications through the existing booking
// notification category. Notification failures must never interrupt
// processing operations.
async function notifyProcessingCustomer(job, event = "status") {
  try {
    if (!job?.booking) return;

    const bookingId = job.booking._id || job.booking;
    const booking = await Booking.findById(bookingId);

    if (!booking?.customerId) return;

    const statusMessages = {
      Pending: "Your processing job has been created and is pending.",
      "In Progress": "Your produce processing is now in progress.",
      Completed: "Your produce processing has been completed.",
      Cancelled: "Your processing job has been cancelled."
    };

    const message =
      event === "created"
        ? `Your ${job.serviceType} processing job has been created. Current status: ${job.status}.`
        : statusMessages[job.status];

    if (!message) return;

    await createCustomerNotification({
      customerId: booking.customerId,
      type: "booking",
      title: "Processing update",
      message,
      relatedBooking: booking._id
    });
  } catch (error) {
    console.error(
      "Processing customer notification error:",
      error.message
    );
  }
}

async function validateVendor(vendorId) {
  if (!vendorId) return;

  if (!mongoose.isValidObjectId(vendorId)) {
    throw createError("Invalid vendor ID");
  }

  const vendor = await User.findOne({
    _id: vendorId,
    role: "vendor",
    vendorApprovalStatus: "approved",
    isActive: true
  });

  if (!vendor) {
    throw createError("Vendor is not approved or active");
  }
}

async function validateUnit(unitId) {
  if (!unitId) return null;

  if (!mongoose.isValidObjectId(unitId)) {
    throw createError("Invalid mobile unit ID");
  }

  const unit = await Unit.findById(unitId);

  if (!unit) {
    throw createError("Mobile processing unit not found", 404);
  }

  return unit;
}

async function validateUnitAssignment(
  unitId,
  serviceType,
  bookingId,
  options = {}
) {
  if (!unitId) return null;

  if (!mongoose.isValidObjectId(unitId)) {
    throw createError("Invalid mobile unit ID");
  }

  const unit = await Unit.findById(unitId);

  if (!unit) {
    throw createError("Mobile processing unit not found", 404);
  }

  if (
    !Array.isArray(unit.services) ||
    !unit.services.includes(serviceType)
  ) {
    throw createError(
      "Selected mobile unit does not support this processing service"
    );
  }

  if (!options.requireAvailable) {
    return unit;
  }

  const assignedBookingId = unit.assignedBooking
    ? unit.assignedBooking.toString()
    : null;

  const requestedBookingId = bookingId
    ? bookingId.toString()
    : null;

  const isAssignedToMatchingBooking =
    unit.status === "Assigned" &&
    Boolean(requestedBookingId) &&
    assignedBookingId === requestedBookingId;

  const canKeepCurrentProcessingUnit =
    options.allowCurrentProcessing === true &&
    unit.status === "Processing";

  if (
    unit.status !== "Available" &&
    !isAssignedToMatchingBooking &&
    !canKeepCurrentProcessingUnit
  ) {
    throw createError(
      `Mobile unit is not available. Current status: ${unit.status}`,
      409
    );
  }

  const conflictQuery = {
    unit: unit._id,
    status: { $in: ["Pending", "In Progress"] }
  };

  if (options.currentJobId) {
    conflictQuery._id = {
      $ne: options.currentJobId
    };
  }

  const conflictingJob = await ProcessingJob.findOne(
    conflictQuery
  );

  if (conflictingJob) {
    throw createError(
      "Mobile unit is already reserved by another active processing job",
      409
    );
  }

  return unit;
}

// Customer bookings use User IDs.
// Admin/Staff bookings use Farmer profile IDs.
// Manual jobs without a booking can use an existing Farmer or User ID.
async function validateFarmerReference(
  farmerId,
  linkedBooking = null
) {
  if (!farmerId) return;

  if (!mongoose.isValidObjectId(farmerId)) {
    throw createError("Invalid farmer reference ID");
  }

  if (linkedBooking) {
    if (
      !linkedBooking.farmerId ||
      farmerId.toString() !== linkedBooking.farmerId.toString()
    ) {
      throw createError(
        "Farmer reference does not match the linked booking"
      );
    }

    if (linkedBooking.customerId) {
      const customer = await User.findOne({
        _id: farmerId,
        role: "customer"
      }).select("_id");

      if (
        !customer ||
        customer._id.toString() !==
          linkedBooking.customerId.toString()
      ) {
        throw createError("Customer reference not found", 404);
      }

      return;
    }

    const farmer = await Farmer.findById(farmerId).select("_id");

    if (!farmer) {
      throw createError("Farmer profile not found", 404);
    }

    return;
  }

  const [farmer, user] = await Promise.all([
    Farmer.findById(farmerId).select("_id"),
    User.findById(farmerId).select("_id")
  ]);

  if (!farmer && !user) {
    throw createError("Farmer reference not found", 404);
  }
}

function sendRouteError(res, error, fallbackMessage) {
  const status = Number.isInteger(error.status)
    ? error.status
    : error.name === "ValidationError" ||
        error.name === "CastError"
      ? 400
      : 500;

  return res.status(status).json({
    success: false,
    message:
      status === 500
        ? fallbackMessage
        : error.message || fallbackMessage
  });
}

// --------------------------------------------------
// GET ALL PROCESSING JOBS
// --------------------------------------------------

router.get(
  "/",
  permissionForRequest("processing"),
  async (req, res) => {
    try {
      const jobs = await ProcessingJob.find()
        .populate("vendor", "name email")
        .populate("unit", "name vehicleNumber status")
        .populate("booking")
        .sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        count: jobs.length,
        jobs
      });
    } catch (error) {
      return sendRouteError(
        res,
        error,
        "Failed to fetch processing jobs"
      );
    }
  }
);

// --------------------------------------------------
// CREATE PROCESSING JOB
// --------------------------------------------------

router.post(
  "/",
  permissionForRequest("processing"),
  async (req, res) => {
    try {
      const {
        booking,
        farmer,
        farmerId,
        vendor,
        unit,
        serviceType,
        crop,
        seedQuantity,
        quantityUnit,
        oilExtracted,
        processingDate,
        status,
        notes
      } = req.body;

      const linkedBooking = await validateBooking(booking);

      const bookingFarmer = linkedBooking
        ? validateText(linkedBooking.farmer, "Farmer", true)
        : null;

      const suppliedFarmer =
        farmer === undefined || farmer === null
          ? null
          : validateText(farmer, "Farmer", true);

      if (
        linkedBooking &&
        suppliedFarmer !== null &&
        suppliedFarmer !== bookingFarmer
      ) {
        throw createError(
          "Farmer name must match the linked booking"
        );
      }

      const finalFarmer = linkedBooking
        ? bookingFarmer
        : validateText(farmer, "Farmer", true);

      const finalService =
        serviceType || linkedBooking?.service;

      if (!allowedServices.includes(finalService)) {
        throw createError("Invalid processing service");
      }

      const finalCrop = validateText(
        crop !== undefined
          ? crop
          : linkedBooking?.crop || "",
        "Crop"
      );

      const finalQuantityUnit = validateQuantityUnit(
        quantityUnit ||
          linkedBooking?.quantityUnit ||
          "kg"
      );

      const finalSeedQuantity = validateQuantity(
        seedQuantity !== undefined
          ? seedQuantity
          : linkedBooking?.quantity,
        "Seed quantity"
      );

      const finalOilExtracted = validateQuantity(
        oilExtracted === undefined ? 0 : oilExtracted,
        "Oil quantity"
      );

      const finalProcessingDate =
        processingDate === undefined
          ? new Date()
          : validateDate(
              processingDate,
              "Processing date"
            );

      const finalStatus = status || "Pending";

      if (!allowedStatuses.includes(finalStatus)) {
        throw createError("Invalid processing status");
      }

      const finalNotes = validateText(
        notes ?? "",
        "Notes"
      );

      const finalFarmerId =
        linkedBooking?.farmerId || farmerId || null;

      await validateFarmerReference(
        finalFarmerId,
        linkedBooking
      );

      await validateVendor(vendor);

      const finalBookingId =
        linkedBooking?._id || booking || null;

      if (
        finalStatus === "Pending" ||
        finalStatus === "In Progress"
      ) {
        await validateUnitAssignment(
          unit,
          finalService,
          finalBookingId,
          { requireAvailable: true }
        );
      } else if (unit) {
        await validateUnitAssignment(
          unit,
          finalService,
          finalBookingId
        );
      }

      const job = await ProcessingJob.create({
        jobId: `HI-PROC-${Date.now()}`,
        booking: linkedBooking?._id || null,
        farmer: finalFarmer,
        farmerId: finalFarmerId,
        vendor: vendor || null,
        unit: unit || null,
        serviceType: finalService,
        crop: finalCrop,
        seedQuantity: finalSeedQuantity,
        quantityUnit: finalQuantityUnit,
        oilExtracted: finalOilExtracted,
        processingDate: finalProcessingDate,
        status: finalStatus,
        completionDate:
          finalStatus === "Completed"
            ? new Date()
            : null,
        notes: finalNotes
      });

      await notifyProcessingCustomer(job, "created");

      return res.status(201).json({
        success: true,
        message: "Processing job created successfully",
        job
      });
    } catch (error) {
      return sendRouteError(
        res,
        error,
        "Failed to create processing job"
      );
    }
  }
);

// --------------------------------------------------
// GET SINGLE PROCESSING JOB
// --------------------------------------------------

router.get(
  "/:id",
  permissionForRequest("processing"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing job ID"
        });
      }

      const job = await ProcessingJob.findById(
        req.params.id
      )
        .populate("vendor", "name email")
        .populate("unit", "name vehicleNumber status")
        .populate("booking");

      if (!job) {
        return res.status(404).json({
          success: false,
          message: "Processing job not found"
        });
      }

      return res.status(200).json({
        success: true,
        job
      });
    } catch (error) {
      return sendRouteError(
        res,
        error,
        "Failed to fetch processing job"
      );
    }
  }
);

// --------------------------------------------------
// UPDATE PROCESSING JOB
// --------------------------------------------------

router.put(
  "/:id",
  permissionForRequest("processing"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing job ID"
        });
      }

      const existingJob = await ProcessingJob.findById(
        req.params.id
      );

      if (!existingJob) {
        return res.status(404).json({
          success: false,
          message: "Processing job not found"
        });
      }

      const allowedFields = [
        "booking",
        "farmer",
        "farmerId",
        "vendor",
        "unit",
        "serviceType",
        "crop",
        "seedQuantity",
        "quantityUnit",
        "oilExtracted",
        "processingDate",
        "status",
        "notes"
      ];

      const updates = {};

      allowedFields.forEach(field => {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      });

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          success: false,
          message: "No valid processing job fields provided"
        });
      }

      const bookingWasProvided =
        Object.prototype.hasOwnProperty.call(
          updates,
          "booking"
        );

      let linkedBooking = null;

      if (bookingWasProvided) {
        if (
          updates.booking === null ||
          updates.booking === ""
        ) {
          updates.booking = null;
        } else {
          linkedBooking = await validateBooking(
            updates.booking
          );

          if (req.body.farmer === undefined) {
            updates.farmer = linkedBooking.farmer;
          }

          if (req.body.serviceType === undefined) {
            updates.serviceType = linkedBooking.service;
          }

          if (req.body.crop === undefined) {
            updates.crop = linkedBooking.crop || "";
          }

          if (req.body.quantityUnit === undefined) {
            updates.quantityUnit =
              linkedBooking.quantityUnit || "kg";
          }

          if (req.body.seedQuantity === undefined) {
            updates.seedQuantity = linkedBooking.quantity;
          }

          if (req.body.farmerId === undefined) {
            updates.farmerId =
              linkedBooking.farmerId || null;
          }
        }
      }

      if (updates.farmer !== undefined) {
        updates.farmer = validateText(
          updates.farmer,
          "Farmer",
          true
        );

        const bookingForFarmerValidation = bookingWasProvided
          ? linkedBooking
          : existingJob.booking
            ? await validateBooking(existingJob.booking)
            : null;

        if (bookingForFarmerValidation) {
          const bookingFarmer = validateText(
            bookingForFarmerValidation.farmer,
            "Farmer",
            true
          );

          if (updates.farmer !== bookingFarmer) {
            throw createError(
              "Farmer name must match the linked booking"
            );
          }

          updates.farmer = bookingFarmer;
        }
      }

      if (updates.farmerId !== undefined) {
        const bookingForValidation = bookingWasProvided
          ? linkedBooking
          : existingJob.booking
            ? await validateBooking(existingJob.booking)
            : null;

        if (bookingForValidation) {
          const expectedFarmerId =
            bookingForValidation.farmerId
              ? bookingForValidation.farmerId.toString()
              : null;

          const suppliedFarmerId =
            updates.farmerId === null ||
            updates.farmerId === ""
              ? null
              : updates.farmerId.toString();

          if (
            suppliedFarmerId !== expectedFarmerId
          ) {
            throw createError(
              "Farmer reference must match the linked booking"
            );
          }

          updates.farmerId =
            bookingForValidation.farmerId || null;
        } else if (
          updates.farmerId === null ||
          updates.farmerId === ""
        ) {
          updates.farmerId = null;
        } else {
          await validateFarmerReference(
            updates.farmerId
          );
        }
      }

      if (updates.vendor !== undefined) {
        if (
          updates.vendor === null ||
          updates.vendor === ""
        ) {
          updates.vendor = null;
        } else {
          await validateVendor(updates.vendor);
        }
      }

      if (updates.unit !== undefined) {
        if (
          updates.unit === null ||
          updates.unit === ""
        ) {
          updates.unit = null;
        }
      }

      if (updates.serviceType !== undefined) {
        if (!allowedServices.includes(updates.serviceType)) {
          throw createError("Invalid processing service");
        }
      }

      if (updates.crop !== undefined) {
        updates.crop = validateText(
          updates.crop,
          "Crop"
        );
      }

      if (updates.seedQuantity !== undefined) {
        updates.seedQuantity = validateQuantity(
          updates.seedQuantity,
          "Seed quantity"
        );
      }

      if (updates.oilExtracted !== undefined) {
        updates.oilExtracted = validateQuantity(
          updates.oilExtracted,
          "Oil quantity"
        );
      }

      if (updates.quantityUnit !== undefined) {
        updates.quantityUnit = validateQuantityUnit(
          updates.quantityUnit
        );
      }

      if (updates.processingDate !== undefined) {
        updates.processingDate = validateDate(
          updates.processingDate,
          "Processing date"
        );
      }

      if (updates.status !== undefined) {
        if (!allowedStatuses.includes(updates.status)) {
          throw createError("Invalid processing status");
        }

        validateStatusTransition(
          existingJob.status,
          updates.status
        );

        if (
          updates.status === "Completed" &&
          existingJob.status !== "Completed"
        ) {
          updates.completionDate =
            existingJob.completionDate || new Date();
        }
      }

      const finalUnitId =
        updates.unit !== undefined
          ? updates.unit
          : existingJob.unit;

      const finalServiceType =
        updates.serviceType !== undefined
          ? updates.serviceType
          : existingJob.serviceType;

      const finalBookingId = bookingWasProvided
        ? linkedBooking?._id || null
        : existingJob.booking || null;

      const finalJobStatus =
        updates.status !== undefined
          ? updates.status
          : existingJob.status;

      if (finalUnitId) {
        const isActiveJob =
          finalJobStatus === "Pending" ||
          finalJobStatus === "In Progress";

        await validateUnitAssignment(
          finalUnitId,
          finalServiceType,
          finalBookingId,
          {
            requireAvailable: isActiveJob,
            currentJobId: existingJob._id,
            allowCurrentProcessing:
              existingJob.status === "In Progress" &&
              finalJobStatus === "In Progress" &&
              String(existingJob.unit) ===
                String(finalUnitId)
          }
        );
      }

      if (updates.notes !== undefined) {
        updates.notes = validateText(
          updates.notes,
          "Notes"
        );
      }

      const job = await ProcessingJob.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        {
          new: true,
          runValidators: true
        }
      );

      if (!job) {
        return res.status(404).json({
          success: false,
          message: "Processing job not found"
        });
      }

      if (
        updates.status !== undefined &&
        updates.status !== existingJob.status
      ) {
        await notifyProcessingCustomer(job, "status");
      }

      return res.status(200).json({
        success: true,
        message: "Processing job updated successfully",
        job
      });
    } catch (error) {
      return sendRouteError(
        res,
        error,
        "Failed to update processing job"
      );
    }
  }
);

// --------------------------------------------------
// UPDATE PROCESSING STATUS
// --------------------------------------------------

router.patch(
  "/:id/status",
  permissionForRequest("processing"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing job ID"
        });
      }

      const { status } = req.body;

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing status"
        });
      }

      const existingJob = await ProcessingJob.findById(
        req.params.id
      );

      if (!existingJob) {
        return res.status(404).json({
          success: false,
          message: "Processing job not found"
        });
      }

      validateStatusTransition(
        existingJob.status,
        status
      );

      if (
        status === "Pending" ||
        status === "In Progress"
      ) {
        await validateUnitAssignment(
          existingJob.unit,
          existingJob.serviceType,
          existingJob.booking,
          {
            requireAvailable: true,
            currentJobId: existingJob._id,
            allowCurrentProcessing:
              existingJob.status === "In Progress" &&
              status === "In Progress"
          }
        );
      }

      const statusUpdate = { status };

      if (
        status === "Completed" &&
        existingJob.status !== "Completed"
      ) {
        statusUpdate.completionDate =
          existingJob.completionDate || new Date();
      }

      const job = await ProcessingJob.findByIdAndUpdate(
        req.params.id,
        {
          $set: statusUpdate
        },
        {
          new: true,
          runValidators: true
        }
      );

      if (!job) {
        return res.status(404).json({
          success: false,
          message: "Processing job not found"
        });
      }

      if (status !== existingJob.status) {
        await notifyProcessingCustomer(job, "status");
      }

      return res.status(200).json({
        success: true,
        message: "Processing status updated successfully",
        job
      });
    } catch (error) {
      return sendRouteError(
        res,
        error,
        "Failed to update processing status"
      );
    }
  }
);

// --------------------------------------------------
// DELETE PROCESSING JOB
// Preserve processing history.
// Cancel a job instead of deleting it.
// --------------------------------------------------

router.delete(
  "/:id",
  permissionForRequest("processing"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing job ID"
        });
      }

      const job = await ProcessingJob.findById(
        req.params.id
      );

      if (!job) {
        return res.status(404).json({
          success: false,
          message: "Processing job not found"
        });
      }

      return res.status(409).json({
        success: false,
        message:
          "Processing jobs cannot be deleted because they are part of the processing history. Cancel the job instead."
      });
    } catch (error) {
      return sendRouteError(
        res,
        error,
        "Failed to delete processing job"
      );
    }
  }
);

module.exports = router;
