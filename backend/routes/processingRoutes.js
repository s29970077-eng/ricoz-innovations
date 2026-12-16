
const express = require("express");
const mongoose = require("mongoose");

const ProcessingJob = require("../models/ProcessingJob");
const Unit = require("../models/Unit");
const User = require("../models/User");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

// Authentication and module access
router.use(protect);
router.use(moduleAccess("processing"));

// =====================================
// GET ALL PROCESSING JOBS
// =====================================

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

// =====================================
// CREATE PROCESSING JOB
// =====================================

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

      if (!farmer || !serviceType || seedQuantity === undefined) {
        return res.status(400).json({
          success: false,
          message: "Farmer, service type and seed quantity are required"
        });
      }

      if (!Number.isFinite(Number(seedQuantity)) || Number(seedQuantity) < 0) {
        return res.status(400).json({
          success: false,
          message: "Seed quantity must be a valid non-negative number"
        });
      }

      if (
        oilExtracted !== undefined &&
        (!Number.isFinite(Number(oilExtracted)) || Number(oilExtracted) < 0)
      ) {
        return res.status(400).json({
          success: false,
          message: "Extracted oil quantity must be a valid non-negative number"
        });
      }

      if (vendor && !mongoose.isValidObjectId(vendor)) {
        return res.status(400).json({
          success: false,
          message: "Invalid vendor ID"
        });
      }

      if (unit && !mongoose.isValidObjectId(unit)) {
        return res.status(400).json({
          success: false,
          message: "Invalid unit ID"
        });
      }

      if (vendor) {
        const vendorUser = await User.findOne({
          _id: vendor,
          role: "vendor",
          vendorApprovalStatus: "approved",
          isActive: true
        });

        if (!vendorUser) {
          return res.status(400).json({
            success: false,
            message: "Vendor is not approved or active"
          });
        }
      }

      if (unit) {
        const mobileUnit = await Unit.findById(unit);

        if (!mobileUnit) {
          return res.status(404).json({
            success: false,
            message: "Mobile processing unit not found"
          });
        }
      }

      const job = await ProcessingJob.create({
        jobId: `HI-PROC-${Date.now()}`,
        booking: booking || null,
        farmer,
        farmerId: farmerId || null,
        vendor: vendor || null,
        unit: unit || null,
        serviceType,
        crop: crop || "",
        seedQuantity: Number(seedQuantity),
        quantityUnit: quantityUnit || "kg",
        oilExtracted: Number(oilExtracted || 0),
        processingDate: processingDate || new Date(),
        status: status || "Pending",
        completionDate: status === "Completed" ? new Date() : null,
        notes: notes || ""
      });

      res.status(201).json({
        success: true,
        message: "Processing job created successfully",
        job
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: "Failed to create processing job",
        error: error.message
      });
    }
  }
);

// =====================================
// GET SINGLE PROCESSING JOB
// =====================================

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

// =====================================
// UPDATE PROCESSING JOB
// =====================================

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

      const allowedFields = [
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

      if (
        updates.seedQuantity !== undefined &&
        (!Number.isFinite(Number(updates.seedQuantity)) ||
          Number(updates.seedQuantity) < 0)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid seed quantity"
        });
      }

      if (
        updates.oilExtracted !== undefined &&
        (!Number.isFinite(Number(updates.oilExtracted)) ||
          Number(updates.oilExtracted) < 0)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid extracted oil quantity"
        });
      }

      if (updates.vendor) {
        if (!mongoose.isValidObjectId(updates.vendor)) {
          return res.status(400).json({
            success: false,
            message: "Invalid vendor ID"
          });
        }

        const vendorUser = await User.findOne({
          _id: updates.vendor,
          role: "vendor",
          vendorApprovalStatus: "approved",
          isActive: true
        });

        if (!vendorUser) {
          return res.status(400).json({
            success: false,
            message: "Vendor is not approved or active"
          });
        }
      }

      if (updates.unit) {
        if (!mongoose.isValidObjectId(updates.unit)) {
          return res.status(400).json({
            success: false,
            message: "Invalid unit ID"
          });
        }

        const mobileUnit = await Unit.findById(updates.unit);

        if (!mobileUnit) {
          return res.status(404).json({
            success: false,
            message: "Mobile processing unit not found"
          });
        }
      }

      if (updates.seedQuantity !== undefined) {
        updates.seedQuantity = Number(updates.seedQuantity);
      }

      if (updates.oilExtracted !== undefined) {
        updates.oilExtracted = Number(updates.oilExtracted);
      }

      if (updates.status === "Completed") {
        updates.completionDate = new Date();
      } else if (updates.status && updates.status !== "Completed") {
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

      if (!job) {
        return res.status(404).json({
          success: false,
          message: "Processing job not found"
        });
      }

      res.status(200).json({
        success: true,
        message: "Processing job updated successfully",
        job
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: "Failed to update processing job",
        error: error.message
      });
    }
  }
);

// =====================================
// UPDATE PROCESSING STATUS
// =====================================

router.patch(
  "/:id/status",
  permissionForRequest("processing"),
  async (req, res) => {
    try {
      const { status } = req.body;

      const allowedStatuses = [
        "Pending",
        "In Progress",
        "Completed",
        "Cancelled"
      ];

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

      const updates = {
        status,
        completionDate: status === "Completed" ? new Date() : null
      };

      const job = await ProcessingJob.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        { new: true, runValidators: true }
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

// =====================================
// DELETE PROCESSING JOB
// =====================================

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
