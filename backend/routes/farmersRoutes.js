
const express = require("express");
const mongoose = require("mongoose");

const Farmer = require("../models/Farmer");
const Booking = require("../models/Booking");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

// =====================================
// SECURITY
// =====================================

router.use(protect);
router.use(moduleAccess("farmers"));

const validateId = (id) => mongoose.isValidObjectId(id);

// =====================================
// GET ALL FARMERS
// GET /api/farmers
// =====================================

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

// =====================================
// ADD FARMER
// POST /api/farmers
// =====================================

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
    } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof phone !== "string" ||
      !phone.trim() ||
      typeof village !== "string" ||
      !village.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, phone and village are required"
      });
    }

    if (
      landSize !== undefined &&
      (!Number.isFinite(Number(landSize)) || Number(landSize) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Land size must be a valid non-negative number"
      });
    }

    if (
      estimatedQuantity !== undefined &&
      (!Number.isFinite(Number(estimatedQuantity)) ||
        Number(estimatedQuantity) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Estimated quantity must be a valid non-negative number"
      });
    }

    if (crops !== undefined && !Array.isArray(crops)) {
      return res.status(400).json({
        success: false,
        message: "Crops must be provided as an array"
      });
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
      crops: crops || [],
      estimatedQuantity:
        estimatedQuantity === undefined ? 0 : Number(estimatedQuantity),
      ...(status ? { status } : {})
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

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to add farmer"
    });
  }
});

// =====================================
// UPDATE FARMER
// PUT /api/farmers/:id
// =====================================

router.put("/:id", permissionForRequest("farmers"), async (req, res) => {
  try {
    const { id } = req.params;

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

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    if (updates.name !== undefined) {
      if (typeof updates.name !== "string" || !updates.name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Valid farmer name is required"
        });
      }

      updates.name = updates.name.trim();
    }

    if (updates.phone !== undefined) {
      if (typeof updates.phone !== "string" || !updates.phone.trim()) {
        return res.status(400).json({
          success: false,
          message: "Valid phone number is required"
        });
      }

      updates.phone = updates.phone.trim();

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

    ["email", "village", "district", "state"].forEach((field) => {
      if (updates[field] !== undefined) {
        if (typeof updates[field] !== "string") {
          throw new Error(`${field} must be text`);
        }

        updates[field] = updates[field].trim();
      }
    });

    if (updates.landSize !== undefined) {
      if (
        !Number.isFinite(Number(updates.landSize)) ||
        Number(updates.landSize) < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Land size must be a valid non-negative number"
        });
      }

      updates.landSize = Number(updates.landSize);
    }

    if (updates.estimatedQuantity !== undefined) {
      if (
        !Number.isFinite(Number(updates.estimatedQuantity)) ||
        Number(updates.estimatedQuantity) < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Estimated quantity must be a valid non-negative number"
        });
      }

      updates.estimatedQuantity = Number(updates.estimatedQuantity);
    }

    if (updates.crops !== undefined && !Array.isArray(updates.crops)) {
      return res.status(400).json({
        success: false,
        message: "Crops must be provided as an array"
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

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to update farmer"
    });
  }
});

// =====================================
// DELETE FARMER
// DELETE /api/farmers/:id
// =====================================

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

    const linkedBooking = await Booking.findOne({
      farmerId: String(farmer._id)
    });

    if (linkedBooking) {
      return res.status(409).json({
        success: false,
        message: "This farmer is linked to an existing booking and cannot be deleted"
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
