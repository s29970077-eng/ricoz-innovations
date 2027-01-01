
const express = require("express");
const mongoose = require("mongoose");

const Payment = require("../models/Payment");
const Invoice = require("../models/Invoice");
const Booking = require("../models/Booking");
const User = require("../models/User");

const {
  createCustomerNotification
} = require("../notificationService");

const invoiceService = require("../invoiceService");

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

// =====================================
// VALIDATION HELPERS
// =====================================

const isValidOptionalText = (value, maxLength) =>
  typeof value === "string" &&
  value.trim().length <= maxLength;

const validateAmount = value =>
  value !== null &&
  value !== "" &&
  value !== undefined &&
  Number.isFinite(Number(value)) &&
  Number(value) > 0;

const validateCurrency = value =>
  typeof value === "string" &&
  /^[A-Za-z]{3}$/.test(value.trim());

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

  const record = await Model.findById(id).select(
    expectedRole ? "_id role" : "_id"
  );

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
// NOTIFICATION HELPERS
// =====================================

function formatPaymentAmount(amount, currency = "INR") {
  const numericAmount = Number(amount);
  const currencyCode = String(currency || "INR").toUpperCase();

  if (!Number.isFinite(numericAmount)) {
    return `${currencyCode} ${amount}`;
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: 2
    }).format(numericAmount);
  } catch {
    return `${currencyCode} ${numericAmount.toLocaleString("en-IN")}`;
  }
}

async function notifyPaymentCustomer(payment, booking = null) {
  const customerId =
    payment.customer?._id ||
    payment.customer ||
    booking?.customerId?._id ||
    booking?.customerId ||
    null;

  if (!customerId) return;

  const amount = formatPaymentAmount(
    payment.amount,
    payment.currency
  );

  const statusMessages = {
    Pending: {
      title: "Payment recorded",
      message: `A payment of ${amount} has been recorded and is awaiting confirmation.`
    },
    Completed: {
      title: "Payment completed",
      message: `Your payment of ${amount} has been marked as completed.`
    },
    Failed: {
      title: "Payment unsuccessful",
      message: `Your payment of ${amount} could not be completed. Please contact the team if you need assistance.`
    },
    Refunded: {
      title: "Payment refunded",
      message: `Your payment of ${amount} has been marked as refunded.`
    }
  };

  const notification = statusMessages[payment.status];

  if (!notification) return;

  await createCustomerNotification({
    customerId,
    type: "payment",
    title: notification.title,
    message: notification.message,
    relatedBooking:
      payment.booking?._id ||
      payment.booking ||
      booking?._id ||
      null,
    relatedPayment: payment._id
  });
};

// =====================================
// GET ALL PAYMENTS
// =====================================

router.get(
  "/",
  permissionForRequest("payments"),
  async (req, res) => {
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
      console.error("Fetch payments error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch payments."
      });
    }
  }
);

// =====================================
// CREATE PAYMENT
// =====================================

router.post(
  "/",
  permissionForRequest("payments"),
  async (req, res) => {
    try {
      const {
        booking,
        customer,
        farmer,
        amount,
        currency,
        paymentMethod,
        transactionId,
        status,
        paymentDate,
        notes
      } = req.body;

      if (!validateAmount(amount)) {
        return res.status(400).json({
          success: false,
          message: "Payment amount must be greater than zero."
        });
      }

      if (
        currency !== undefined &&
        !validateCurrency(currency)
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid three-letter currency code."
        });
      }

      const selectedMethod = paymentMethod || "UPI";
      const selectedStatus = status || "Pending";

      if (!PAYMENT_METHODS.includes(selectedMethod)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment method."
        });
      }

      if (!PAYMENT_STATUSES.includes(selectedStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment status."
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

      let existingBooking = null;

      if (bookingResult.value) {
        existingBooking = await Booking.findById(
          bookingResult.value
        );

        if (!existingBooking) {
          return res.status(404).json({
            success: false,
            message: "Booking not found."
          });
        }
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

      if (
        existingBooking?.customerId &&
        customerResult.value &&
        String(existingBooking.customerId) !==
          String(customerResult.value)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "The selected customer does not match the customer linked to this booking."
        });
      }

      const paymentCustomer =
        existingBooking?.customerId ||
        customerResult.value ||
        null;

      const dateResult = validateDate(paymentDate);

      if (!dateResult.valid) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment date."
        });
      }

      let finalPaymentDate = dateResult.value;

      if (selectedStatus === "Completed" && !finalPaymentDate) {
        finalPaymentDate = new Date();
      }

      const payment = await Payment.create({
        paymentId: `HI-PAY-${Date.now()}`,
        booking: bookingResult.value,
        customer: paymentCustomer,
        farmer: farmer ? farmer.trim() : "",
        amount: Number(amount),
        currency: currency
          ? currency.trim().toUpperCase()
          : "INR",
        paymentMethod: selectedMethod,
        transactionId: transactionId
          ? transactionId.trim()
          : "",
        status: selectedStatus,
        paymentDate: finalPaymentDate,
        notes: notes ? notes.trim() : ""
      });

      await notifyPaymentCustomer(payment, existingBooking);

      const invoiceSync = await invoiceService.syncInvoiceForPayment(
        payment,
        existingBooking
      );

      return res.status(201).json({
        success: true,
        message: "Payment recorded successfully.",
        payment,
        invoiceSync
      });
    } catch (error) {
      console.error("Create payment error:", error);

      return res.status(400).json({
        success: false,
        message: "Failed to record payment.",
        error: error.message
      });
    }
  }
);

// =====================================
// GET SINGLE PAYMENT
// =====================================

router.get(
  "/:id",
  permissionForRequest("payments"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment ID."
        });
      }

      const payment = await Payment.findById(req.params.id)
        .populate("booking")
        .populate("customer", "name email");

      if (!payment) {
        return res.status(404).json({
          success: false,
          message: "Payment not found."
        });
      }

      return res.status(200).json({
        success: true,
        payment
      });
    } catch (error) {
      console.error("Fetch payment error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch payment.",
        error: error.message
      });
    }
  }
);

// =====================================
// UPDATE PAYMENT DETAILS
// Status changes must use PATCH /:id/status
// =====================================

router.put(
  "/:id",
  permissionForRequest("payments"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment ID."
        });
      }

      if (
        Object.prototype.hasOwnProperty.call(
          req.body,
          "status"
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Update payment status using the dedicated status endpoint."
        });
      }

      const existingPayment = await Payment.findById(
        req.params.id
      );

      if (!existingPayment) {
        return res.status(404).json({
          success: false,
          message: "Payment not found."
        });
      }

      const allowedFields = [
        "booking",
        "customer",
        "farmer",
        "amount",
        "currency",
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
          message: "No valid payment fields provided."
        });
      }

      if (
        updates.amount !== undefined &&
        !validateAmount(updates.amount)
      ) {
        return res.status(400).json({
          success: false,
          message: "Payment amount must be greater than zero."
        });
      }

      if (updates.amount !== undefined) {
        updates.amount = Number(updates.amount);
      }

      if (updates.currency !== undefined) {
        if (!validateCurrency(updates.currency)) {
          return res.status(400).json({
            success: false,
            message: "Enter a valid three-letter currency code."
          });
        }

        updates.currency = updates.currency.trim().toUpperCase();
      }

      if (
        updates.paymentMethod !== undefined &&
        !PAYMENT_METHODS.includes(updates.paymentMethod)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment method."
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
            message: "Invalid payment date."
          });
        }

        updates.paymentDate = result.value;
      }

      const bookingId =
        updates.booking !== undefined
          ? updates.booking
          : existingPayment.booking;

      let linkedBooking = null;

      if (bookingId) {
        linkedBooking = await Booking.findById(bookingId);

        if (!linkedBooking) {
          return res.status(404).json({
            success: false,
            message: "Booking not found."
          });
        }
      }

      if (linkedBooking?.customerId) {
        if (
          updates.customer !== undefined &&
          updates.customer !== null &&
          String(updates.customer) !==
            String(linkedBooking.customerId)
        ) {
          return res.status(400).json({
            success: false,
            message:
              "The selected customer does not match the customer linked to this booking."
          });
        }

        updates.customer = linkedBooking.customerId;
      }

      // =====================================
      // PROTECT EXISTING INVOICE OWNERSHIP
      // =====================================

      const existingInvoice = await Invoice.findOne({
        payment: existingPayment._id
      }).select("customer invoiceNumber");

      if (existingInvoice) {
        const effectiveCustomer =
          linkedBooking?.customerId ||
          (
            updates.customer !== undefined
              ? updates.customer
              : existingPayment.customer
          ) ||
          null;

        const currentInvoiceCustomer =
          existingInvoice.customer || null;

        if (
          String(effectiveCustomer || "") !==
          String(currentInvoiceCustomer || "")
        ) {
          return res.status(409).json({
            success: false,
            message:
              "This payment already has an invoice. Its customer cannot be changed because the invoice must remain assigned to its original customer.",
            invoice: {
              invoiceNumber: existingInvoice.invoiceNumber
            }
          });
        }
      }

      const payment = await Payment.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        {
          new: true,
          runValidators: true
        }
      );

      if (!payment) {
        return res.status(404).json({
          success: false,
          message: "Payment not found."
        });
      }

      const invoiceSync = await invoiceService.syncInvoiceForPayment(
        payment,
        linkedBooking
      );

      return res.status(200).json({
        success: true,
        message: "Payment updated successfully.",
        payment,
        invoiceSync
      });
    } catch (error) {
      console.error("Update payment error:", error);

      return res.status(400).json({
        success: false,
        message: "Failed to update payment.",
        error: error.message
      });
    }
  }
);

// =====================================
// UPDATE PAYMENT STATUS
// =====================================

router.patch(
  "/:id/status",
  permissionForRequest("payments"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment ID."
        });
      }

      const { status } = req.body;

      if (!PAYMENT_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment status."
        });
      }

      const currentPayment = await Payment.findById(
        req.params.id
      );

      if (!currentPayment) {
        return res.status(404).json({
          success: false,
          message: "Payment not found."
        });
      }

      const currentStatus = currentPayment.status;

      // Razorpay statuses can only change through verified gateway processing.
      if (currentPayment.gateway === "Razorpay") {
        if (status === currentStatus) {
          return res.status(200).json({
            success: true,
            message: "Payment status is already set.",
            payment: currentPayment
          });
        }

        return res.status(403).json({
          success: false,
          message: "Razorpay payment statuses can only be changed through server-side gateway verification."
        });
      }

      // Repeating the same status is idempotent.
      if (status === currentStatus) {
        return res.status(200).json({
          success: true,
          message: "Payment status is already set.",
          payment: currentPayment
        });
      }

      const permitted =
        ALLOWED_TRANSITIONS[currentStatus] || [];

      if (!permitted.includes(status)) {
        return res.status(409).json({
          success: false,
          message:
            `Invalid payment status transition: ${currentStatus} to ${status}`
        });
      }

      const updates = { status };

      // Preserve the first recorded completion date.
      if (
        status === "Completed" &&
        !currentPayment.paymentDate
      ) {
        updates.paymentDate = new Date();
      }

      const payment = await Payment.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        {
          new: true,
          runValidators: true
        }
      );

      if (!payment) {
        return res.status(404).json({
          success: false,
          message: "Payment not found."
        });
      }

      const linkedBooking = payment.booking
        ? await Booking.findById(payment.booking)
        : null;

      await notifyPaymentCustomer(payment, linkedBooking);

      const invoiceSync = await invoiceService.syncInvoiceForPayment(
        payment,
        linkedBooking
      );

      return res.status(200).json({
        success: true,
        message: "Payment status updated successfully.",
        payment,
        invoiceSync
      });
    } catch (error) {
      console.error("Update payment status error:", error);

      return res.status(400).json({
        success: false,
        message: "Failed to update payment status.",
        error: error.message
      });
    }
  }
);

// =====================================
// DELETE PAYMENT
// Financial history must be preserved.
// =====================================

router.delete(
  "/:id",
  permissionForRequest("payments"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment ID."
        });
      }

      const payment = await Payment.findById(req.params.id);

      if (!payment) {
        return res.status(404).json({
          success: false,
          message: "Payment not found."
        });
      }

      const linkedInvoice = await Invoice.findOne({
        payment: payment._id
      }).select("_id invoiceNumber status");

      if (linkedInvoice) {
        return res.status(409).json({
          success: false,
          message:
            "This payment has an invoice and cannot be deleted. Update its status to Refunded when applicable, or retain the record for audit purposes.",
          invoice: {
            invoiceNumber: linkedInvoice.invoiceNumber,
            status: linkedInvoice.status
          }
        });
      }

      // Preserve all payment records for financial history.
      return res.status(409).json({
        success: false,
        message:
          "Payment records cannot be deleted because financial history must be preserved."
      });
    } catch (error) {
      console.error("Delete payment error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to delete payment."
      });
    }
  }
);

module.exports = router;
