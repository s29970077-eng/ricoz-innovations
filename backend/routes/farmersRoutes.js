
const express = require("express");
const mongoose = require("mongoose");

const Farmer = require("../models/Farmer");
const Booking = require("../models/Booking");
const ProcessingJob = require("../models/ProcessingJob");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);
router.use(moduleAccess("farmers"));

const ALLOWED_STATUSES = ["Active", "Inactive"];

const validateId = (id) => mongoose.isValidObjectId(id);

const validateText = (value, field, required = false) => {
  if (value === undefined || value === null) {
    return required ? `${field} is required` : null;
  }

  if (typeof value !== "string") {
    return `${field} must be text`;
  }

  if (required && !value.trim()) {
    return `${field} is required`;
  }

  return null;
};

const validateNumber = (value, field) => {
  if (
    value === null ||
    value === "" ||
    typeof value === "boolean" ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  ) {
    return `${field} must be a valid non-negative number`;
  }

  return null;
};

const validateCrops = (crops) => {
  if (crops === undefined) return null;

  if (
    !Array.isArray(crops) ||
    !crops.every(
      (crop) =>
        typeof crop === "string" &&
        crop.trim().length > 0
    )
  ) {
    return "Crops must be an array of non-empty text values";
  }

  return null;
};

const validateStatus = (status) => {
  if (
    status !== undefined &&
    !ALLOWED_STATUSES.includes(status)
  ) {
    return "Status must be Active or Inactive";
  }

  return null;
};

// GET ALL FARMERS
router.get("/", permissionForRequest("farmers"), async (req, res) => {
  try {
    const farmers = await Farmer.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: farmers.length,
      farmers
    });
  } catch (error) {
    console.error("Fetch farmers error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch farmers"
    });
  }
});

// ADD FARMER
router.post("/", permissionForRequest("farmers"), async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      village,
      district,
      state,
      landSize,
      crops,
      estimatedQuantity,
      status
    } = req.body || {};

    for (const [field, value] of Object.entries({
      name,
      phone,
      village
    })) {
      const error = validateText(value, field, true);

      if (error) {
        return res.status(400).json({
          success: false,
          message: error
        });
      }
    }

    for (const [field, value] of Object.entries({
      email,
      district,
      state
    })) {
      const error = validateText(value, field);

      if (error) {
        return res.status(400).json({
          success: false,
          message: error
        });
      }
    }

    const cropError = validateCrops(crops);

    if (cropError) {
      return res.status(400).json({
        success: false,
        message: cropError
      });
    }

    const statusError = validateStatus(status);

    if (statusError) {
      return res.status(400).json({
        success: false,
        message: statusError
      });
    }

    for (const [field, value] of Object.entries({
      landSize,
      estimatedQuantity
    })) {
      if (value !== undefined) {
        const error = validateNumber(value, field);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }
      }
    }

    const normalizedPhone = phone.trim();

    const existingFarmer = await Farmer.findOne({
      phone: normalizedPhone
    });

    if (existingFarmer) {
      return res.status(409).json({
        success: false,
        message: "A farmer with this phone number already exists"
      });
    }

    const farmer = await Farmer.create({
      name: name.trim(),
      phone: normalizedPhone,
      email: email?.trim() || "",
      village: village.trim(),
      district: district?.trim() || "",
      state: state?.trim() || "Karnataka",
      landSize: landSize === undefined ? 0 : Number(landSize),
      crops: crops ? crops.map((crop) => crop.trim()) : [],
      estimatedQuantity:
        estimatedQuantity === undefined
          ? 0
          : Number(estimatedQuantity),
      ...(status !== undefined ? { status } : {})
    });

    return res.status(201).json({
      success: true,
      message: "Farmer added successfully",
      farmer
    });
  } catch (error) {
    console.error("Add farmer error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A farmer with this phone number already exists"
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid farmer details"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to add farmer"
    });
  }
});

// UPDATE FARMER
router.put("/:id", permissionForRequest("farmers"), async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body || {};

    if (!validateId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid farmer ID"
      });
    }

    const allowedFields = [
      "name",
      "phone",
      "email",
      "village",
      "district",
      "state",
      "landSize",
      "crops",
      "estimatedQuantity",
      "status"
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    for (const field of ["name", "phone", "village"]) {
      if (updates[field] !== undefined) {
        const error = validateText(updates[field], field, true);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates[field] = updates[field].trim();
      }
    }

    for (const field of ["email", "district", "state"]) {
      if (updates[field] !== undefined) {
        const error = validateText(updates[field], field);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates[field] = updates[field].trim();
      }
    }

    if (updates.phone !== undefined) {
      const duplicatePhone = await Farmer.findOne({
        phone: updates.phone,
        _id: { $ne: id }
      });

      if (duplicatePhone) {
        return res.status(409).json({
          success: false,
          message: "Another farmer already uses this phone number"
        });
      }
    }

    for (const field of ["landSize", "estimatedQuantity"]) {
      if (updates[field] !== undefined) {
        const error = validateNumber(updates[field], field);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates[field] = Number(updates[field]);
      }
    }

    const cropError = validateCrops(updates.crops);

    if (cropError) {
      return res.status(400).json({
        success: false,
        message: cropError
      });
    }

    if (updates.crops !== undefined) {
      updates.crops = updates.crops.map((crop) => crop.trim());
    }

    const statusError = validateStatus(updates.status);

    if (statusError) {
      return res.status(400).json({
        success: false,
        message: statusError
      });
    }

    const farmer = await Farmer.findByIdAndUpdate(
      id,
      { $set: updates },
      {
        new: true,
        runValidators: true
      }
    );

    if (!farmer) {
      return res.status(404).json({
        success: false,
        message: "Farmer not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Farmer updated successfully",
      farmer
    });
  } catch (error) {
    console.error("Update farmer error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Another farmer already uses this phone number"
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid farmer details"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update farmer"
    });
  }
});

// DELETE FARMER
router.delete("/:id", permissionForRequest("farmers"), async (req, res) => {
  try {
    const { id } = req.params;

    if (!validateId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid farmer ID"
      });
    }

    const farmer = await Farmer.findById(id);

    if (!farmer) {
      return res.status(404).json({
        success: false,
        message: "Farmer not found"
      });
    }

    const farmerId = String(farmer._id);

    const [linkedBooking, linkedProcessingJob] = await Promise.all([
      Booking.findOne({ farmerId }),
      ProcessingJob.findOne({ farmerId: farmer._id })
    ]);

    if (linkedBooking || linkedProcessingJob) {
      return res.status(409).json({
        success: false,
        message:
          "This farmer is linked to an existing booking or processing job and cannot be deleted"
      });
    }

    await farmer.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Farmer deleted successfully"
    });
  } catch (error) {
    console.error("Delete farmer error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete farmer"
    });
  }
});

module.exports = router;
