
const express = require("express");
const mongoose = require("mongoose");

const Unit = require("../models/Unit");
const User = require("../models/User");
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
router.use(moduleAccess("units"));

// =====================================
// GET ALL MOBILE UNITS
// GET /api/units
// =====================================

router.get("/", permissionForRequest("units"), async (req, res) => {
  try {
    const units = await Unit.find()
      .populate("assignedVendor", "name email")
      .populate("assignedBooking", "bookingId farmer service status")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: units.length,
      units
    });
  } catch (error) {
    console.error("Fetch units error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch mobile units"
    });
  }
});

// =====================================
// CREATE MOBILE UNIT
// POST /api/units
// =====================================

router.post("/", permissionForRequest("units"), async (req, res) => {
  try {
    const {
      unitId,
      name,
      vehicleNumber,
      unitType,
      capacity,
      capacityUnit,
      services,
      status,
      currentLocation,
      operatorName,
      contactNumber,
      lastServiceDate,
      notes
    } = req.body;

    if (!name || !vehicleNumber) {
      return res.status(400).json({
        success: false,
        message: "Unit name and vehicle number are required"
      });
    }

    const unit = await Unit.create({
      unitId: unitId || `UNIT-${Date.now()}`,
      name,
      vehicleNumber,
      unitType,
      capacity,
      capacityUnit,
      services,
      status,
      currentLocation,
      operatorName,
      contactNumber,
      lastServiceDate,
      notes
    });

    return res.status(201).json({
      success: true,
      message: "Mobile unit created successfully",
      unit
    });
  } catch (error) {
    console.error("Create unit error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Unit ID or vehicle number already exists"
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
      message: "Unable to create mobile unit"
    });
  }
});

// =====================================
// GET SINGLE MOBILE UNIT
// GET /api/units/:id
// =====================================

router.get("/:id", permissionForRequest("units"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid unit ID"
      });
    }

    const unit = await Unit.findById(req.params.id)
      .populate("assignedVendor", "name email")
      .populate("assignedBooking", "bookingId farmer service status");

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Mobile unit not found"
      });
    }

    return res.status(200).json({
      success: true,
      unit
    });
  } catch (error) {
    console.error("Get unit error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch mobile unit"
    });
  }
});

// =====================================
// UPDATE MOBILE UNIT
// PUT /api/units/:id
// =====================================

router.put("/:id", permissionForRequest("units"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid unit ID"
      });
    }

    const allowedFields = [
      "name",
      "vehicleNumber",
      "unitType",
      "capacity",
      "capacityUnit",
      "services",
      "status",
      "currentLocation",
      "operatorName",
      "contactNumber",
      "lastServiceDate",
      "notes"
    ];

    const updates = {};

    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const unit = await Unit.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      {
        new: true,
        runValidators: true
      }
    );

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Mobile unit not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Mobile unit updated successfully",
      unit
    });
  } catch (error) {
    console.error("Update unit error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Vehicle number already exists"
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
      message: "Unable to update mobile unit"
    });
  }
});

// =====================================
// UPDATE UNIT STATUS
// PATCH /api/units/:id/status
// =====================================

router.patch("/:id/status", permissionForRequest("units"), async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = [
      "Available",
      "Assigned",
      "On Route",
      "Processing",
      "Maintenance",
      "Inactive"
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mobile unit status"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid unit ID"
      });
    }

    const unit = await Unit.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true, runValidators: true }
    );

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Mobile unit not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Unit status updated successfully",
      unit
    });
  } catch (error) {
    console.error("Unit status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update unit status"
    });
  }
});

// =====================================
// UPDATE UNIT LOCATION
// PATCH /api/units/:id/location
// =====================================

router.patch("/:id/location", permissionForRequest("units"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid unit ID"
      });
    }

    const { village, district, state, latitude, longitude } = req.body;

    const location = {};

    if (village !== undefined) location["currentLocation.village"] = village;
    if (district !== undefined) location["currentLocation.district"] = district;
    if (state !== undefined) location["currentLocation.state"] = state;
    if (latitude !== undefined) location["currentLocation.latitude"] = latitude;
    if (longitude !== undefined) location["currentLocation.longitude"] = longitude;

    const unit = await Unit.findByIdAndUpdate(
      req.params.id,
      { $set: location },
      { new: true, runValidators: true }
    );

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Mobile unit not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Unit location updated successfully",
      unit
    });
  } catch (error) {
    console.error("Unit location error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update unit location"
    });
  }
});

// =====================================
// ASSIGN VENDOR AND BOOKING TO UNIT
// PATCH /api/units/:id/assign
// =====================================

router.patch("/:id/assign", permissionForRequest("units"), async (req, res) => {
  try {
    const { vendorId, bookingId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid unit ID"
      });
    }

    if (vendorId && !mongoose.Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vendor ID"
      });
    }

    if (bookingId && !mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const unit = await Unit.findById(req.params.id);

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Mobile unit not found"
      });
    }

    if (vendorId) {
      const vendor = await User.findOne({
        _id: vendorId,
        role: "vendor",
        vendorApprovalStatus: "approved",
        isActive: true
      });

      if (!vendor) {
        return res.status(404).json({
          success: false,
          message: "Approved and active vendor not found"
        });
      }

      unit.assignedVendor = vendor._id;
    }

    if (bookingId) {
      const booking = await Booking.findById(bookingId);

      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found"
        });
      }

      if (
        vendorId &&
        booking.vendorId &&
        booking.vendorId.toString() !== vendorId
      ) {
        return res.status(400).json({
          success: false,
          message: "Booking is assigned to a different vendor"
        });
      }

      unit.assignedBooking = booking._id;
    }

    unit.status = "Assigned";

    await unit.save();

    return res.status(200).json({
      success: true,
      message: "Vendor and booking assigned to unit successfully",
      unit
    });
  } catch (error) {
    console.error("Assign unit error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to assign unit"
    });
  }
});

// =====================================
// DELETE MOBILE UNIT
// DELETE /api/units/:id
// =====================================

router.delete("/:id", permissionForRequest("units"), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid unit ID"
      });
    }

    const unit = await Unit.findById(req.params.id);

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Mobile unit not found"
      });
    }

    if (unit.assignedBooking) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete a unit with an assigned booking. Unassign it first."
      });
    }

    await unit.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Mobile unit deleted successfully"
    });
  } catch (error) {
    console.error("Delete unit error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete mobile unit"
    });
  }
});

module.exports = router;
