const express = require("express");
const mongoose = require("mongoose");

const Payment = require("../models/Payment");
const Booking = require("../models/Booking");
const User = require("../models/User");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

const PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Card",
  "Bank Transfer",
  "Other"
];

const PAYMENT_STATUSES = [
  "Pending",
  "Completed",
  "Failed",
  "Refunded"
];

const ALLOWED_TRANSITIONS = {
  Pending: ["Completed", "Failed"],
  Failed: ["Pending"],
  Completed: ["Refunded"],
  Refunded: []
};

router.use(protect);
router.use(moduleAccess("payments"));

const isValidOptionalText = (value, maxLength) =>
  typeof value === "string" && value.trim().length <= maxLength;

const validateAmount = value =>
  value !== null &&
  value !== "" &&
  value !== undefined &&
  Number.isFinite(Number(value)) &&
  Number(value) > 0;

const validateDate = value => {
  if (value === null || value === "") {
    return { valid: true, value: null };
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return { valid: false, value: null };
  }

  return { valid: true, value: date };
};

const validateRelatedRecord = async (
  id,
  Model,
  label,
  expectedRole = null
) => {
  if (id === null || id === "") {
    return { valid: true, value: null };
  }

  if (!mongoose.isValidObjectId(id)) {
    return {
      valid: false,
      status: 400,
      message: `Invalid ${label} ID`
    };
  }

  const record = await Model.findById(id)
    .select(expectedRole ? "_id role" : "_id");

  if (!record) {
    return {
      valid: false,
      status: 404,
      message: `${label} not found`
    };
  }

  if (expectedRole && record.role !== expectedRole) {
    return {
      valid: false,
      status: 400,
      message: `Selected ${label.toLowerCase()} must have the ${expectedRole} role`
    };
  }

  return { valid: true, value: record._id };
};

const validateTextFields = (body, res) => {
  const fields = [
    ["farmer", 120, "Farmer name"],
    ["transactionId", 120, "Transaction ID"],
    ["notes", 2000, "Notes"]
  ];

  for (const [field, limit, label] of fields) {
    if (
      body[field] !== undefined &&
      !isValidOptionalText(body[field], limit)
    ) {
      res.status(400).json({
        success: false,
        message: `${label} must be text and cannot exceed ${limit} characters`
      });
      return false;
    }
  }

  return true;
};

// =====================================
// GET ALL PAYMENTS
// =====================================

router.get("/", permissionForRequest("payments"), async (req, res) => {
  try {
    const payments = await Payment.find()
      .populate("booking")
      .populate("customer", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: payments.length,
      payments
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch payments"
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

    if (!validateAmount(amount)) {
      return res.status(400).json({
        success: false,
        message: "Payment amount must be greater than zero"
      });
    }

    const selectedMethod = paymentMethod || "UPI";
    const selectedStatus = status || "Pending";

    if (!PAYMENT_METHODS.includes(selectedMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method"
      });
    }

    if (!PAYMENT_STATUSES.includes(selectedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status"
      });
    }

    if (!validateTextFields(req.body, res)) return;

    const bookingResult = await validateRelatedRecord(
      booking || null,
      Booking,
      "Booking"
    );

    if (!bookingResult.valid) {
      return res.status(bookingResult.status).json({
        success: false,
        message: bookingResult.message
      });
    }

    const customerResult = await validateRelatedRecord(
      customer || null,
      User,
      "Customer",
      "customer"
    );

    if (!customerResult.valid) {
      return res.status(customerResult.status).json({
        success: false,
        message: customerResult.message
      });
    }

    const dateResult = validateDate(paymentDate);

    if (!dateResult.valid) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment date"
      });
    }

    let finalPaymentDate = dateResult.value;

    if (selectedStatus === "Completed" && !finalPaymentDate) {
      finalPaymentDate = new Date();
    }

    const payment = await Payment.create({
      paymentId: `HI-PAY-${Date.now()}`,
      booking: bookingResult.value,
      customer: customerResult.value,
      farmer: farmer ? farmer.trim() : "",
      amount: Number(amount),
      paymentMethod: selectedMethod,
      transactionId: transactionId ? transactionId.trim() : "",
      status: selectedStatus,
      paymentDate: finalPaymentDate,
      notes: notes ? notes.trim() : ""
    });

    return res.status(201).json({
      success: true,
      message: "Payment recorded successfully",
      payment
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Failed to record payment"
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

    return res.status(200).json({
      success: true,
      payment
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch payment"
    });
  }
});

// =====================================
// UPDATE PAYMENT DETAILS
// Status changes must use PATCH /:id/status
// =====================================

router.put("/:id", permissionForRequest("payments"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID"
      });
    }

    if (Object.prototype.hasOwnProperty.call(req.body, "status")) {
      return res.status(400).json({
        success: false,
        message: "Update payment status using the dedicated status endpoint"
      });
    }

    const allowedFields = [
      "booking",
      "customer",
      "farmer",
      "amount",
      "paymentMethod",
      "transactionId",
      "paymentDate",
      "notes"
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
        message: "No valid payment fields provided"
      });
    }

    if (
      updates.amount !== undefined &&
      !validateAmount(updates.amount)
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment amount must be greater than zero"
      });
    }

    if (updates.amount !== undefined) {
      updates.amount = Number(updates.amount);
    }

    if (
      updates.paymentMethod !== undefined &&
      !PAYMENT_METHODS.includes(updates.paymentMethod)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method"
      });
    }

    if (!validateTextFields(updates, res)) return;

    if (updates.booking !== undefined) {
      const result = await validateRelatedRecord(
        updates.booking,
        Booking,
        "Booking"
      );

      if (!result.valid) {
        return res.status(result.status).json({
          success: false,
          message: result.message
        });
      }

      updates.booking = result.value;
    }

    if (updates.customer !== undefined) {
      const result = await validateRelatedRecord(
        updates.customer,
        User,
        "Customer",
        "customer"
      );

      if (!result.valid) {
        return res.status(result.status).json({
          success: false,
          message: result.message
        });
      }

      updates.customer = result.value;
    }

    if (updates.paymentDate !== undefined) {
      const result = validateDate(updates.paymentDate);

      if (!result.valid) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment date"
        });
      }

      updates.paymentDate = result.value;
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

    return res.status(200).json({
      success: true,
      message: "Payment updated successfully",
      payment
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Failed to update payment"
    });
  }
});

// =====================================
// UPDATE PAYMENT STATUS
// =====================================

router.patch("/:id/status", permissionForRequest("payments"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID"
      });
    }

    const { status } = req.body;

    if (!PAYMENT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status"
      });
    }

    const currentPayment = await Payment.findById(req.params.id);

    if (!currentPayment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    const currentStatus = currentPayment.status;

    // Repeating the same status is idempotent.
    if (status === currentStatus) {
      return res.status(200).json({
        success: true,
        message: "Payment status is already set",
        payment: currentPayment
      });
    }

    const permitted = ALLOWED_TRANSITIONS[currentStatus] || [];

    if (!permitted.includes(status)) {
      return res.status(409).json({
        success: false,
        message: `Invalid payment status transition: ${currentStatus} to ${status}`
      });
    }

    const updates = { status };

    // Preserve the first recorded completion date.
    if (status === "Completed" && !currentPayment.paymentDate) {
      updates.paymentDate = new Date();
    }

    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: "Payment status updated successfully",
      payment
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Failed to update payment status"
    });
  }
});

// =====================================
// DELETE PAYMENT
// Financial history must be preserved.
// =====================================

router.delete("/:id", permissionForRequest("payments"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID"
      });
    }

    const payment = await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found"
      });
    }

    return res.status(409).json({
      success: false,
      message: "Payment records cannot be deleted because financial history must be preserved"
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete payment"
    });
  }
});

module.exports = router;