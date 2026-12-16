
const express = require("express");
const mongoose = require("mongoose");

const Payment = require("../models/Payment");
const Booking = require("../models/Booking");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);
router.use(moduleAccess("payments"));

// =====================================
// GET ALL PAYMENTS
// =====================================

router.get("/", permissionForRequest("payments"), async (req, res) => {
  try {
    const payments = await Payment.find()
      .populate("booking")
      .populate("customer", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: payments.length,
      payments
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch payments",
      error: error.message
    });
  }
});

// =====================================
// CREATE PAYMENT
// =====================================

router.post("/", permissionForRequest("payments"), async (req, res) => {
  try {
    const {
      booking,
      customer,
      farmer,
      amount,
      paymentMethod,
      transactionId,
      status,
      paymentDate,
      notes
    } = req.body;

    if (amount === undefined || !Number.isFinite(Number(amount)) || Number(amount) < 0) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid non-negative payment amount"
      });
    }

    if (booking) {
      if (!mongoose.isValidObjectId(booking)) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking ID"
        });
      }

      const existingBooking = await Booking.findById(booking);

      if (!existingBooking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found"
        });
      }
    }

    const payment = await Payment.create({
      paymentId: `HI-PAY-${Date.now()}`,
      booking: booking || null,
      customer: customer || null,
      farmer: farmer || "",
      amount: Number(amount),
      paymentMethod: paymentMethod || "UPI",
      transactionId: transactionId || "",
      status: status || "Pending",
      paymentDate: status === "Completed"
        ? (paymentDate || new Date())
        : (paymentDate || null),
      notes: notes || ""
    });

    res.status(201).json({
      success: true,
      message: "Payment recorded successfully",
      payment
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Failed to record payment",
      error: error.message
    });
  }
});

// =====================================
// GET SINGLE PAYMENT
// =====================================

router.get("/:id", permissionForRequest("payments"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID"
      });
    }

    const payment = await Payment.findById(req.params.id)
      .populate("booking")
      .populate("customer", "name email");

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    res.status(200).json({
      success: true,
      payment
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch payment",
      error: error.message
    });
  }
});

// =====================================
// UPDATE PAYMENT
// =====================================

router.put("/:id", permissionForRequest("payments"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID"
      });
    }

    const allowedFields = [
      "booking",
      "customer",
      "farmer",
      "amount",
      "paymentMethod",
      "transactionId",
      "status",
      "paymentDate",
      "notes"
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (
      updates.amount !== undefined &&
      (!Number.isFinite(Number(updates.amount)) || Number(updates.amount) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment amount"
      });
    }

    if (updates.amount !== undefined) {
      updates.amount = Number(updates.amount);
    }

    if (updates.booking) {
      if (!mongoose.isValidObjectId(updates.booking)) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking ID"
        });
      }

      const existingBooking = await Booking.findById(updates.booking);

      if (!existingBooking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found"
        });
      }
    }

    if (updates.status === "Completed" && !updates.paymentDate) {
      updates.paymentDate = new Date();
    }

    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Payment updated successfully",
      payment
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Failed to update payment",
      error: error.message
    });
  }
});

// =====================================
// UPDATE PAYMENT STATUS
// =====================================

router.patch("/:id/status", permissionForRequest("payments"), async (req, res) => {
  try {
    const allowedStatuses = [
      "Pending",
      "Completed",
      "Failed",
      "Refunded"
    ];

    const { status } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID"
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status"
      });
    }

    const updates = { status };

    if (status === "Completed") {
      updates.paymentDate = new Date();
    }

    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Payment status updated successfully",
      payment
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: "Failed to update payment status",
      error: error.message
    });
  }
});

// =====================================
// DELETE PAYMENT
// =====================================

router.delete("/:id", permissionForRequest("payments"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID"
      });
    }

    const payment = await Payment.findByIdAndDelete(req.params.id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Payment deleted successfully"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete payment",
      error: error.message
    });
  }
});

module.exports = router;
