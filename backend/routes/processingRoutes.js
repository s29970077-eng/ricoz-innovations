
const express = require("express");
const mongoose = require("mongoose");

const ProcessingJob = require("../models/ProcessingJob");
const Booking = require("../models/Booking");
const Unit = require("../models/Unit");
const User = require("../models/User");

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

router.use(protect);
router.use(moduleAccess("processing"));

async function validateBooking(bookingId) {
  if (!bookingId) return null;

  if (!mongoose.isValidObjectId(bookingId)) {
    const error = new Error("Invalid booking ID");
    error.status = 400;
    throw error;
  }

  const booking = await Booking.findById(bookingId);

  if (!booking) {
    const error = new Error("Linked booking not found");
    error.status = 404;
    throw error;
  }

  return booking;
}

async function validateVendor(vendorId) {
  if (!vendorId) return;

  if (!mongoose.isValidObjectId(vendorId)) {
    const error = new Error("Invalid vendor ID");
    error.status = 400;
    throw error;
  }

  const vendor = await User.findOne({
    _id: vendorId,
    role: "vendor",
    vendorApprovalStatus: "approved",
    isActive: true
  });

  if (!vendor) {
    const error = new Error("Vendor is not approved or active");
    error.status = 400;
    throw error;
  }
}

async function validateUnit(unitId) {
  if (!unitId) return;

  if (!mongoose.isValidObjectId(unitId)) {
    const error = new Error("Invalid mobile unit ID");
    error.status = 400;
    throw error;
  }

  const unit = await Unit.findById(unitId);

  if (!unit) {
    const error = new Error("Mobile processing unit not found");
    error.status = 404;
    throw error;
  }
}

function validateQuantity(value, fieldName) {
  if (
    value === undefined ||
    value === null ||
    value === "" ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  ) {
    const error = new Error(`${fieldName} must be a valid non-negative number`);
    error.status = 400;
    throw error;
  }
}

function validateQuantityUnit(value) {
  if (!allowedUnits.includes(value)) {
    const error = new Error("Quantity unit must be kg, quintal or batch");
    error.status = 400;
    throw error;
  }
}

// GET ALL PROCESSING JOBS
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

      res.status(200).json({
        success: true,
        count: jobs.length,
        jobs
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch processing jobs",
        error: error.message
      });
    }
  }
);

// CREATE PROCESSING JOB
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

      const finalFarmer =
        farmer || linkedBooking?.farmer;

      const finalService =
        serviceType || linkedBooking?.service;

      const finalCrop =
        crop !== undefined ? crop : linkedBooking?.crop || "";

      const finalQuantityUnit =
        quantityUnit || linkedBooking?.quantityUnit || "kg";

      const finalSeedQuantity =
        seedQuantity !== undefined
          ? seedQuantity
          : linkedBooking?.quantity;

      if (!finalFarmer || !finalService || finalSeedQuantity === undefined) {
        return res.status(400).json({
          success: false,
          message: "Farmer, service type and seed quantity are required"
        });
      }

      if (!allowedServices.includes(finalService)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing service"
        });
      }

      validateQuantity(finalSeedQuantity, "Seed quantity");
      validateQuantity(oilExtracted === undefined ? 0 : oilExtracted, "Oil quantity");
      validateQuantityUnit(finalQuantityUnit);

      if (farmerId && !mongoose.isValidObjectId(farmerId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid farmer reference ID"
        });
      }

      await validateVendor(vendor);
      await validateUnit(unit);

      const finalStatus = status || "Pending";

      if (!allowedStatuses.includes(finalStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing status"
        });
      }

      const job = await ProcessingJob.create({
        jobId: `HI-PROC-${Date.now()}`,
        booking: linkedBooking?._id || null,
        farmer: finalFarmer,
        farmerId: farmerId || null,
        vendor: vendor || null,
        unit: unit || null,
        serviceType: finalService,
        crop: finalCrop,
        seedQuantity: Number(finalSeedQuantity),
        quantityUnit: finalQuantityUnit,
        oilExtracted: Number(oilExtracted || 0),
        processingDate: processingDate || new Date(),
        status: finalStatus,
        completionDate:
          finalStatus === "Completed" ? new Date() : null,
        notes: notes || ""
      });

      res.status(201).json({
        success: true,
        message: "Processing job created successfully",
        job
      });
    } catch (error) {
      res.status(error.status || 400).json({
        success: false,
        message: "Failed to create processing job",
        error: error.message
      });
    }
  }
);

// GET SINGLE PROCESSING JOB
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

      const job = await ProcessingJob.findById(req.params.id)
        .populate("vendor", "name email")
        .populate("unit", "name vehicleNumber status")
        .populate("booking");

      if (!job) {
        return res.status(404).json({
          success: false,
          message: "Processing job not found"
        });
      }

      res.status(200).json({
        success: true,
        job
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch processing job",
        error: error.message
      });
    }
  }
);

// UPDATE PROCESSING JOB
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

      const existingJob = await ProcessingJob.findById(req.params.id);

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

      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      });

      if (updates.booking) {
        const linkedBooking = await validateBooking(updates.booking);

        if (!req.body.farmer) updates.farmer = linkedBooking.farmer;
        if (!req.body.serviceType) updates.serviceType = linkedBooking.service;
        if (!req.body.crop) updates.crop = linkedBooking.crop || "";
        if (!req.body.quantityUnit) {
          updates.quantityUnit = linkedBooking.quantityUnit || "kg";
        }
        if (req.body.seedQuantity === undefined) {
          updates.seedQuantity = linkedBooking.quantity;
        }
      } else if (updates.booking === null || updates.booking === "") {
        updates.booking = null;
      }

      if (
        updates.farmerId &&
        !mongoose.isValidObjectId(updates.farmerId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid farmer reference ID"
        });
      }

      if (updates.seedQuantity !== undefined) {
        validateQuantity(updates.seedQuantity, "Seed quantity");
        updates.seedQuantity = Number(updates.seedQuantity);
      }

      if (updates.oilExtracted !== undefined) {
        validateQuantity(updates.oilExtracted, "Oil quantity");
        updates.oilExtracted = Number(updates.oilExtracted);
      }

      if (updates.quantityUnit !== undefined) {
        validateQuantityUnit(updates.quantityUnit);
      }

      if (
        updates.serviceType !== undefined &&
        !allowedServices.includes(updates.serviceType)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing service"
        });
      }

      if (updates.status && !allowedStatuses.includes(updates.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing status"
        });
      }

      if (updates.vendor) {
        await validateVendor(updates.vendor);
      }

      if (updates.unit) {
        await validateUnit(updates.unit);
      }

      if (updates.status === "Completed") {
        updates.completionDate = new Date();
      } else if (
        updates.status &&
        updates.status !== "Completed"
      ) {
        updates.completionDate = null;
      }

      const job = await ProcessingJob.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        {
          new: true,
          runValidators: true
        }
      );

      res.status(200).json({
        success: true,
        message: "Processing job updated successfully",
        job
      });
    } catch (error) {
      res.status(error.status || 400).json({
        success: false,
        message: "Failed to update processing job",
        error: error.message
      });
    }
  }
);

// UPDATE PROCESSING STATUS
router.patch(
  "/:id/status",
  permissionForRequest("processing"),
  async (req, res) => {
    try {
      const { status } = req.body;

      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing job ID"
        });
      }

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid processing status"
        });
      }

      const job = await ProcessingJob.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            status,
            completionDate:
              status === "Completed" ? new Date() : null
          }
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

      res.status(200).json({
        success: true,
        message: "Processing status updated successfully",
        job
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: "Failed to update processing status",
        error: error.message
      });
    }
  }
);

// DELETE PROCESSING JOB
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

      const job = await ProcessingJob.findByIdAndDelete(req.params.id);

      if (!job) {
        return res.status(404).json({
          success: false,
          message: "Processing job not found"
        });
      }

      res.status(200).json({
        success: true,
        message: "Processing job deleted successfully"
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to delete processing job",
        error: error.message
      });
    }
  }
);

module.exports = router;
