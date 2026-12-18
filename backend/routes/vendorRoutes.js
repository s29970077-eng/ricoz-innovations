
const express = require("express");
const mongoose = require("mongoose");
const { protect, allowRoles } = require("../middleware/authMiddleware");
const Booking = require("../models/Booking");

const router = express.Router();

router.use(protect, allowRoles("vendor"));

// GET VENDOR PROFILE
router.get("/profile", async (req, res) => {
  try {
    const vendor = req.user;

    res.status(200).json({
      success: true,
      vendor: {
        id: vendor._id,
        name: vendor.name,
        email: vendor.email,
        role: vendor.role,
        approvalStatus: vendor.vendorApprovalStatus,
        isActive: vendor.isActive,
        createdAt: vendor.createdAt
      }
    });
  } catch (error) {
    console.error("Vendor profile error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch vendor profile"
    });
  }
});

// GET ALL BOOKINGS ASSIGNED TO THIS VENDOR
router.get("/bookings", async (req, res) => {
  try {
    const bookings = await Booking.find({
      vendorId: req.user._id
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings
    });
  } catch (error) {
    console.error("Vendor bookings error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch vendor bookings"
    });
  }
});

// GET ONE ASSIGNED BOOKING
router.get("/bookings/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const booking = await Booking.findOne({
      _id: req.params.id,
      vendorId: req.user._id
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Assigned booking not found"
      });
    }

    res.status(200).json({
      success: true,
      booking
    });
  } catch (error) {
    console.error("Vendor booking details error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to fetch booking details"
    });
  }
});

// UPDATE STATUS OF OWN ASSIGNED BOOKING
router.patch("/bookings/:id/status", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const { status } = req.body;

    const allowedTransitions = {
      Pending: "Confirmed",
      Confirmed: "In Progress",
      "In Progress": "Completed"
    };

    if (!Object.values(allowedTransitions).includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Vendors can only move bookings through Confirmed, In Progress and Completed."
      });
    }

    const booking = await Booking.findOne({
      _id: req.params.id,
      vendorId: req.user._id
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Assigned booking not found"
      });
    }

    const expectedNextStatus = allowedTransitions[booking.status];

    if (!expectedNextStatus) {
      return res.status(400).json({
        success: false,
        message: `${booking.status} bookings cannot be updated by vendors.`
      });
    }

    if (status !== expectedNextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid transition. A ${booking.status} booking can only move to ${expectedNextStatus}.`
      });
    }

    booking.status = status;
    await booking.save();

    res.status(200).json({
      success: true,
      message: "Booking status updated successfully",
      booking
    });
  } catch (error) {
    console.error("Vendor booking status update error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update booking status"
    });
  }
});

module.exports = router;
