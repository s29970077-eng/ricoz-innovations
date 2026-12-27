
const express = require("express");
const mongoose = require("mongoose");

const Payment = require("../models/Payment");
const Invoice = require("../models/Invoice");
const Booking = require("../models/Booking");

const {
  createCustomerNotification
} = require("../notificationService");

const {
  syncInvoiceForPayment
} = require("../invoiceService");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);
router.use(moduleAccess("payments"));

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
}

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

      if (
        amount === undefined ||
        !Number.isFinite(Number(amount)) ||
        Number(amount) < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid non-negative payment amount."
        });
      }

      if (
        currency !== undefined &&
        (
          typeof currency !== "string" ||
          !/^[A-Za-z]{3}$/.test(currency.trim())
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid three-letter currency code."
        });
      }

      if (customer && !mongoose.isValidObjectId(customer)) {
        return res.status(400).json({
          success: false,
          message: "Invalid customer ID."
        });
      }

      let existingBooking = null;

      if (booking) {
        if (!mongoose.isValidObjectId(booking)) {
          return res.status(400).json({
            success: false,
            message: "Invalid booking ID."
          });
        }

        existingBooking = await Booking.findById(booking);

        if (!existingBooking) {
          return res.status(404).json({
            success: false,
            message: "Booking not found."
          });
        }
      }

      if (
        existingBooking?.customerId &&
        customer &&
        String(existingBooking.customerId) !== String(customer)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "The selected customer does not match the customer linked to this booking."
        });
      }

      const paymentCustomer =
        existingBooking?.customerId || customer || null;

      const paymentStatus = status || "Pending";

      const payment = await Payment.create({
        paymentId: `HI-PAY-${Date.now()}`,
        booking: booking || null,
        customer: paymentCustomer,
        farmer: farmer || "",
        amount: Number(amount),
        currency: currency
          ? currency.trim().toUpperCase()
          : "INR",
        paymentMethod: paymentMethod || "UPI",
        transactionId: transactionId || "",
        status: paymentStatus,
        paymentDate:
          paymentStatus === "Completed"
            ? paymentDate || new Date()
            : paymentDate || null,
        notes: notes || ""
      });

      await notifyPaymentCustomer(payment, existingBooking);

      const invoiceSync = await syncInvoiceForPayment(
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
// UPDATE PAYMENT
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

      const existingPayment = await Payment.findById(req.params.id);

      if (!existingPayment) {
        return res.status(404).json({
          success: false,
          message: "Payment not found."
        });
      }

      const previousStatus = existingPayment.status;

      const allowedFields = [
        "booking",
        "customer",
        "farmer",
        "amount",
        "currency",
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
        (
          !Number.isFinite(Number(updates.amount)) ||
          Number(updates.amount) < 0
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment amount."
        });
      }

      if (updates.amount !== undefined) {
        updates.amount = Number(updates.amount);
      }

      if (updates.currency !== undefined) {
        if (
          typeof updates.currency !== "string" ||
          !/^[A-Za-z]{3}$/.test(updates.currency.trim())
        ) {
          return res.status(400).json({
            success: false,
            message: "Enter a valid three-letter currency code."
          });
        }

        updates.currency = updates.currency.trim().toUpperCase();
      }

      if (
        updates.customer !== undefined &&
        updates.customer !== null &&
        !mongoose.isValidObjectId(updates.customer)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid customer ID."
        });
      }

      let linkedBooking = null;

      const bookingId =
        updates.booking !== undefined
          ? updates.booking
          : existingPayment.booking;

      if (bookingId) {
        if (!mongoose.isValidObjectId(bookingId)) {
          return res.status(400).json({
            success: false,
            message: "Invalid booking ID."
          });
        }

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
          String(updates.customer) !== String(linkedBooking.customerId)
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

      if (
        updates.status === "Completed" &&
        !updates.paymentDate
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

      if (
        updates.status !== undefined &&
        updates.status !== previousStatus
      ) {
        await notifyPaymentCustomer(payment, linkedBooking);
      }

      const invoiceSync = await syncInvoiceForPayment(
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
          message: "Invalid payment ID."
        });
      }

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment status."
        });
      }

      const existingPayment = await Payment.findById(req.params.id);

      if (!existingPayment) {
        return res.status(404).json({
          success: false,
          message: "Payment not found."
        });
      }

      const previousStatus = existingPayment.status;
      const updates = { status };

      if (status === "Completed") {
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

      if (status !== previousStatus) {
        await notifyPaymentCustomer(payment, linkedBooking);
      }

      const invoiceSync = await syncInvoiceForPayment(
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

      // Keep the payment record intact when an invoice references it.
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

      await Payment.findByIdAndDelete(req.params.id);

      return res.status(200).json({
        success: true,
        message: "Payment deleted successfully."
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
