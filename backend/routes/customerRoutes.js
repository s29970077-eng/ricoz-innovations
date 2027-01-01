const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  protect,
  allowRoles
} = require("../middleware/authMiddleware");

const Payment = require("../models/Payment");
const Booking = require("../models/Booking");
const razorpayGateway = require("../razorpayGateway");
const invoiceService = require("../invoiceService");
const { createCustomerNotification } = require("../notificationService");
const User = require("../models/User");
const Notification = require("../models/Notification");
const NotificationPreference = require("../models/NotificationPreference");
const CustomerFeedback = require("../models/CustomerFeedback");

const Invoice = require("../models/Invoice");
const SupportTicket = require("../models/SupportTicket");
const CustomerAccountActivity = require(
  "../models/CustomerAccountActivity"
);

const recordCustomerAccountActivity = require(
  "../utils/recordCustomerAccountActivity"
);

const router = express.Router();

router.use(protect, allowRoles("customer"));

const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password change attempts. Please try again later."
  }
});


// Limit repeated checkout-order creation attempts.
const razorpayOrderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many payment attempts. Please try again later."
  }
});
const feedbackSubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many feedback submissions. Please try again later."
  }
});

const DEFAULT_NOTIFICATION_PREFERENCES = {
  booking: true,
  payment: true,
  service: true,
  account: true
};

const NOTIFICATION_PREFERENCE_KEYS = Object.keys(
  DEFAULT_NOTIFICATION_PREFERENCES
);

const FEEDBACK_CATEGORIES = [
  "Overall Experience",
  "Booking Experience",
  "Service Quality",
  "Payment Experience",
  "Website Experience",
  "Other"
];

// =====================================
// CUSTOMER PROFILE PHOTO CHANGE COUNTER
// =====================================

router.post("/data-export/profile-photo-change", async (req, res) => {
  try {
    const recorded = await recordCustomerAccountActivity({
      customer: req.user._id,
      action: "profile_photo_changed"
    });

    if (!recorded) {
      return res.status(500).json({
        success: false,
        message: "Unable to record the photo change."
      });
    }

    return res.status(201).json({
      success: true,
      message: "Profile photo change recorded."
    });
  } catch (error) {
    console.error("Profile photo count error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to record the photo change."
    });
  }
});


// =====================================
// EXPORT CUSTOMER ACCOUNT DATA
// =====================================

router.get("/data-export", async (req, res) => {
  try {
    const customerId = req.user._id;

    const [
      customer,
      bookings,
      payments,
      invoices,
      notifications,
      notificationPreferences,
      feedback,
      supportTickets,
      accountActivity,
      profilePhotoChangeCount
    ] = await Promise.all([

      // CUSTOMER DETAILS
      User.findOne({
        _id: customerId,
        role: "customer"
      })
        .select(
          "name email role isActive createdAt updatedAt"
        )
        .lean(),

      // BOOKING HISTORY
      Booking.find({
        customerId
      })
        .select(
          "bookingId farmer service quantity quantityUnit pricePerUnit priceUnit totalAmount currency crop village farmLocation paymentMethod paymentStatus customerRequests date assignedUnit status createdAt updatedAt"
        )
        .sort({ createdAt: -1 })
        .lean(),

      // PAYMENT HISTORY
      Payment.find({
        customer: customerId
      })
        .select(
          "paymentId booking amount currency paymentMethod transactionId status paymentDate createdAt"
        )
        .populate({
          path: "booking",
          select: "bookingId service date",
          match: { customerId }
        })
        .sort({ createdAt: -1 })
        .lean(),

      // INVOICE HISTORY
      Invoice.find({
        customer: customerId
      })
        .select(
          "invoiceNumber bookingId service customerName customerEmail issueDate amount currency paymentMethod status reference createdAt"
        )
        .sort({ issueDate: -1, createdAt: -1 })
        .lean(),

      // NOTIFICATIONS
      Notification.find({
        customerId
      })
        .select(
          "type title message isRead readAt createdAt"
        )
        .sort({ createdAt: -1 })
        .lean(),

      // NOTIFICATION PREFERENCES
      NotificationPreference.findOne({
        customerId
      })
        .select(
          "booking payment service account updatedAt"
        )
        .lean(),

      // FEEDBACK HISTORY
      CustomerFeedback.find({
        customer: customerId
      })
        .select(
          "rating category message createdAt updatedAt"
        )
        .sort({ createdAt: -1 })
        .lean(),

      // CUSTOMER'S OWN SUPPORT TICKETS
      SupportTicket.find({
        customer: customerId,
        requesterRole: "customer"
      })
        .select(
          "ticketNumber subject description category priority status messages.senderRole messages.message messages.createdAt createdAt updatedAt"
        )
        .sort({ createdAt: -1 })
        .lean(),

      // NAME, EMAIL AND PASSWORD ACTIVITY
      CustomerAccountActivity.find({
        customer: customerId,
        action: {
          $in: [
            "name_changed",
            "email_changed",
            "password_changed",
            "password_reset"
          ]
        }
      })
        .select(
          "action previousValue newValue createdAt"
        )
        .sort({ createdAt: -1 })
        .lean(),

      // ONLY THE PHOTO CHANGE COUNT
      CustomerAccountActivity.countDocuments({
        customer: customerId,
        action: "profile_photo_changed"
      })
    ]);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer account not found."
      });
    }

    // Exclude internal administrative notes from booking requests.
    const safeBookings = bookings.map((booking) => ({
      ...booking,

      customerRequests: (
        booking.customerRequests || []
      ).map((request) => ({
        requestType: request.requestType,
        message: request.message,
        status: request.status,
        requestedAt: request.requestedAt,
        reviewedAt: request.reviewedAt
      }))
    }));

    // Exclude internal sender IDs and staff assignments.
    const safeSupportTickets = supportTickets.map((ticket) => ({
      ticketNumber: ticket.ticketNumber,
      subject: ticket.subject,
      description: ticket.description,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,

      messages: (ticket.messages || []).map((message) => ({
        senderRole: message.senderRole,
        message: message.message,
        createdAt: message.createdAt
      }))
    }));

    const passwordEvents = accountActivity.filter(
      (item) =>
        item.action === "password_changed" ||
        item.action === "password_reset"
    );

    const emailChangeCount = accountActivity.filter(
      (item) => item.action === "email_changed"
    ).length;

    const nameChangeCount = accountActivity.filter(
      (item) => item.action === "name_changed"
    ).length;

    const defaultPreferences = {
      booking: true,
      payment: true,
      service: true,
      account: true
    };

    return res.status(200).json({
      success: true,

      exportData: {
        generatedAt: new Date(),

        customer,

        bookings: safeBookings,

        payments,

        invoices,

        notifications,

        notificationPreferences:
          notificationPreferences || defaultPreferences,

        feedback,

        supportTickets: safeSupportTickets,

        accountActivity,

        activitySummary: {
          passwordChangeCount: passwordEvents.length,

          passwordLastChangedAt:
            passwordEvents[0]?.createdAt || null,

          profilePhotoChangeCount,

          emailChangeCount,

          nameChangeCount,

          activityTrackingNote:
            "Activity counts include changes recorded after the account activity tracking feature was enabled. Earlier changes cannot be reconstructed."
        }
      }
    });

  } catch (error) {
    console.error(
      "Customer data export error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to prepare your customer data export."
    });
  }
});

// =====================================
// GET CUSTOMER PROFILE
// =====================================

router.get("/profile", async (req, res) => {
  try {
    const customer = req.user;

    return res.status(200).json({
      success: true,
      message: "Customer profile fetched successfully",
      customer: {
        id: customer._id,
        name: customer.name,
        email: customer.email,
        role: customer.role,
        isActive: customer.isActive,
        createdAt: customer.createdAt
      }
    });
  } catch (error) {
    console.error("Customer profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch customer profile"
    });
  }
});

// =====================================
// UPDATE CUSTOMER PROFILE NAME
// =====================================

router.put("/profile", async (req, res) => {
  try {
    const name = req.body.name;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid name."
      });
    }

    if (name.trim().length > 80) {
      return res.status(400).json({
        success: false,
        message: "Name must be 80 characters or fewer."
      });
    }

    const customer = await User.findById(req.user._id);

    if (!customer || customer.role !== "customer") {
      return res.status(404).json({
        success: false,
        message: "Customer account not found."
      });
    }

    const previousName = customer.name;

customer.name = name.trim();

await customer.save();

if (previousName !== customer.name) {
  await recordCustomerAccountActivity({
    customer: customer._id,
    action: "name_changed",
    previousValue: previousName,
    newValue: customer.name
  });
}

    return res.status(200).json({
      success: true,
      message: "Profile name updated successfully.",
      user: {
        id: customer._id,
        name: customer.name,
        email: customer.email,
        role: customer.role,
        isActive: customer.isActive
      }
    });
  } catch (error) {
    console.error("Customer profile update error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update customer profile."
    });
  }
});

// =====================================
// CHANGE CUSTOMER PASSWORD
// =====================================

router.post(
  "/password/change",
  passwordChangeLimiter,
  async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;

      if (
        typeof currentPassword !== "string" ||
        !currentPassword ||
        typeof newPassword !== "string" ||
        !newPassword
      ) {
        return res.status(400).json({
          success: false,
          message: "Current and new passwords are required."
        });
      }

      if (newPassword.length < 8) {
        return res.status(400).json({
          success: false,
          message: "New password must contain at least 8 characters."
        });
      }

      if (newPassword.length > 128) {
        return res.status(400).json({
          success: false,
          message: "New password is too long."
        });
      }

      if (currentPassword === newPassword) {
        return res.status(400).json({
          success: false,
          message: "Your new password must be different."
        });
      }

      const customer = await User.findById(req.user._id).select("+password");

      if (!customer || customer.role !== "customer") {
        return res.status(404).json({
          success: false,
          message: "Customer account not found."
        });
      }

      const passwordMatches = await customer.comparePassword(
        currentPassword
      );

      if (!passwordMatches) {
        return res.status(401).json({
          success: false,
          message: "Your current password is incorrect."
        });
      }

      customer.password = newPassword;

await customer.save();

await recordCustomerAccountActivity({
  customer: customer._id,
  action: "password_changed"
});

      return res.status(200).json({
        success: true,
        message: "Password changed successfully. Please sign in again."
      });
    } catch (error) {
      console.error("Customer password change error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to change your password."
      });
    }
  }
);

// =====================================
// =====================================
// CREATE RAZORPAY ORDER FOR OWN BOOKING
// =====================================

router.post(
  "/payments/razorpay/order",
  razorpayOrderLimiter,
  async (req, res) => {
    try {
      const { bookingId } = req.body;

      if (
        typeof bookingId !== "string" ||
        !/^[a-f\d]{24}$/i.test(bookingId)
      ) {
        return res.status(400).json({
          success: false,
          message: "A valid booking ID is required."
        });
      }

      const booking = await Booking.findOne({
        _id: bookingId,
        customerId: req.user._id
      });

      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found."
        });
      }

      if (booking.paymentStatus === "Paid") {
        return res.status(409).json({
          success: false,
          message: "This booking has already been paid."
        });
      }

      if (booking.status === "Cancelled") {
        return res.status(400).json({
          success: false,
          message: "A cancelled booking cannot be paid."
        });
      }

      const validPriceUnits = ["kg", "quintal", "batch"];
      const amount = Number(booking.totalAmount);
      const rate = Number(booking.pricePerUnit);

      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !Number.isFinite(rate) ||
        rate <= 0 ||
        !validPriceUnits.includes(booking.priceUnit) ||
        booking.currency !== "INR"
      ) {
        return res.status(400).json({
          success: false,
          message:
            "This booking does not have valid approved pricing. Please contact support."
        });
      }

      const amountInPaise = Math.round(
        (amount + Number.EPSILON) * 100
      );

      if (
        !Number.isSafeInteger(amountInPaise) ||
        amountInPaise <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "The booking amount is invalid."
        });
      }

      const existingPayment = await Payment.findOne({
        booking: booking._id,
        customer: req.user._id,
        gateway: "Razorpay",
        status: "Pending"
      });

      if (
        existingPayment &&
        existingPayment.gatewayOrderId &&
        Math.round(Number(existingPayment.amount) * 100) === amountInPaise
      ) {
        return res.status(200).json({
          success: true,
          message: "Existing payment order retrieved.",
          keyId: razorpayGateway.getRazorpayKeyId(),
          order: {
            id: existingPayment.gatewayOrderId,
            amount: amountInPaise,
            currency: "INR"
          },
          paymentId: existingPayment._id,
          bookingId: booking._id
        });
      }

      const client = razorpayGateway.getRazorpayClient();

      if (!client) {
        return res.status(503).json({
          success: false,
          message: "Online payments are not configured yet."
        });
      }

      const order = await client.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: `HI-${Date.now()}-${String(booking._id).slice(-8)}`,
        notes: {
          bookingId: String(booking._id),
          customerId: String(req.user._id)
        }
      });

      if (
        !order ||
        typeof order.id !== "string" ||
        order.amount !== amountInPaise ||
        order.currency !== "INR"
      ) {
        console.error("Razorpay returned an invalid order response.");

        return res.status(502).json({
          success: false,
          message: "Unable to create a valid payment order."
        });
      }

      const payment = await Payment.create({
        paymentId: `RZP_${order.id}`,
        gateway: "Razorpay",
        gatewayOrderId: order.id,
        gatewayPaymentId: "",
        gatewaySignatureVerified: false,
        booking: booking._id,
        customer: req.user._id,
        farmer: booking.farmer || "",
        amount,
        currency: "INR",
        paymentMethod: "Other",
        transactionId: "",
        status: "Pending",
        paymentDate: null,
        notes: `Razorpay checkout for booking ${booking.bookingId || booking._id}`
      });

      return res.status(201).json({
        success: true,
        message: "Payment order created successfully.",
        keyId: razorpayGateway.getRazorpayKeyId(),
        order: {
          id: order.id,
          amount: order.amount,
          currency: order.currency
        },
        paymentId: payment._id,
        bookingId: booking._id
      });
    } catch (error) {
      console.error("Razorpay order creation error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to create the payment order."
      });
    }
  }
);

// =====================================
// VERIFY RAZORPAY PAYMENT
// =====================================

router.post(
  "/payments/razorpay/verify",
  razorpayOrderLimiter,
  async (req, res) => {
    try {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
        req.body;

      if (
        typeof razorpay_order_id !== "string" ||
        !razorpay_order_id.trim() ||
        typeof razorpay_payment_id !== "string" ||
        !razorpay_payment_id.trim() ||
        typeof razorpay_signature !== "string" ||
        !/^[a-f0-9]{64}$/i.test(razorpay_signature)
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid Razorpay payment verification details are required."
        });
      }

      const payment = await Payment.findOne({
        gateway: "Razorpay",
        gatewayOrderId: razorpay_order_id,
        customer: req.user._id
      });

      if (!payment) {
        return res.status(404).json({
          success: false,
          message: "Payment order not found."
        });
      }

      if (
        payment.gatewayPaymentId &&
        payment.gatewayPaymentId !== razorpay_payment_id
      ) {
        return res.status(409).json({
          success: false,
          message: "This order is already linked to another payment."
        });
      }

      const client = razorpayGateway.getRazorpayClient();

      if (!client) {
        return res.status(503).json({
          success: false,
          message: "Online payments are not configured yet."
        });
      }

      if (!razorpayGateway.verifyPaymentSignature(
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
      )) {
        return res.status(400).json({
          success: false,
          message: "Payment signature verification failed."
        });
      }

      const gatewayPayment = await client.payments.fetch(
        razorpay_payment_id
      );

      const expectedAmount = Math.round(
        (Number(payment.amount) + Number.EPSILON) * 100
      );

      if (
        !gatewayPayment ||
        gatewayPayment.status !== "captured" ||
        gatewayPayment.order_id !== razorpay_order_id ||
        gatewayPayment.amount !== expectedAmount ||
        gatewayPayment.currency !== String(payment.currency).toUpperCase()
      ) {
        return res.status(409).json({
          success: false,
          message: "The payment has not been captured with the expected order amount and currency."
        });
      }

      const booking = await Booking.findOne({
        _id: payment.booking,
        customerId: req.user._id
      });

      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "The booking linked to this payment was not found."
        });
      }

      if (booking.status === "Cancelled") {
        return res.status(409).json({
          success: false,
          message: "The booking is cancelled. Please contact support."
        });
      }

      let completedPayment = payment;

      if (payment.status !== "Completed") {
        if (payment.status !== "Pending") {
          return res.status(409).json({
            success: false,
            message: "This payment is not in a verifiable pending state."
          });
        }

        completedPayment = await Payment.findOneAndUpdate(
          {
            _id: payment._id,
            gateway: "Razorpay",
            status: "Pending"
          },
          {
            $set: {
              status: "Completed",
              gatewayPaymentId: razorpay_payment_id,
              gatewaySignatureVerified: true,
              transactionId: razorpay_payment_id,
              paymentDate: gatewayPayment.created_at
                ? new Date(gatewayPayment.created_at * 1000)
                : new Date()
            }
          },
          {
            new: true,
            runValidators: true
          }
        );

        if (!completedPayment) {
          completedPayment = await Payment.findById(payment._id);

          if (
            !completedPayment ||
            completedPayment.status !== "Completed" ||
            completedPayment.gatewayPaymentId !== razorpay_payment_id
          ) {
            return res.status(409).json({
              success: false,
              message: "Payment status changed concurrently. Please refresh and check your payment history."
            });
          }
        }
      } else if (
        payment.gatewayPaymentId !== razorpay_payment_id ||
        payment.gatewaySignatureVerified !== true
      ) {
        return res.status(409).json({
          success: false,
          message: "The saved payment does not match the verified gateway transaction."
        });
      }

      let updatedBooking = booking;

      if (booking.paymentStatus !== "Paid") {
        updatedBooking = await Booking.findOneAndUpdate(
          {
            _id: booking._id,
            customerId: req.user._id,
            paymentStatus: { $ne: "Paid" }
          },
          {
            $set: {
              paymentStatus: "Paid"
            }
          },
          {
            new: true,
            runValidators: true
          }
        );

        if (!updatedBooking) {
          updatedBooking = await Booking.findOne({
            _id: booking._id,
            customerId: req.user._id
          });

          if (!updatedBooking || updatedBooking.paymentStatus !== "Paid") {
            return res.status(409).json({
              success: false,
              message: "Payment was verified, but booking status needs reconciliation. Please contact support."
            });
          }
        }
      }

      await invoiceService.syncInvoiceForPayment(
        completedPayment,
        updatedBooking
      );

      await createCustomerNotification({
        customerId: req.user._id,
        type: "payment",
        title: "Payment received",
        message: `Your payment for booking ${updatedBooking.bookingId || updatedBooking._id} has been verified successfully.`,
        relatedBooking: updatedBooking._id,
        relatedPayment: completedPayment._id
      });

      return res.status(200).json({
        success: true,
        message: "Payment verified successfully.",
        payment: {
          id: completedPayment._id,
          status: completedPayment.status,
          amount: completedPayment.amount,
          currency: completedPayment.currency,
          transactionId: completedPayment.transactionId
        },
        booking: {
          id: updatedBooking._id,
          paymentStatus: updatedBooking.paymentStatus
        }
      });
    } catch (error) {
      console.error("Razorpay payment verification error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to verify the payment. Please check your payment history before retrying."
      });
    }
  }
);

// GET CUSTOMER'S OWN PAYMENTS
// =====================================

router.get("/payments", async (req, res) => {
  try {
    const payments = await Payment.find({
      customer: req.user._id
    })
      .select(
        "paymentId booking amount currency paymentMethod transactionId status paymentDate createdAt"
      )
      .populate("booking", "bookingId service")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: payments.length,
      payments
    });
  } catch (error) {
    console.error("Customer payments error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch payment history"
    });
  }
});

// =====================================
// SUBMIT CUSTOMER FEEDBACK
// =====================================

router.post(
  "/feedback",
  feedbackSubmissionLimiter,
  async (req, res) => {
    try {
      const { rating, category, message } = req.body;

      if (
        typeof rating !== "number" ||
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 5
      ) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid rating from 1 to 5."
        });
      }

      if (
        typeof category !== "string" ||
        !FEEDBACK_CATEGORIES.includes(category)
      ) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid feedback category."
        });
      }

      if (
        typeof message !== "string" ||
        message.trim().length < 10 ||
        message.trim().length > 2000
      ) {
        return res.status(400).json({
          success: false,
          message: "Feedback must contain between 10 and 2000 characters."
        });
      }

      const feedback = await CustomerFeedback.create({
        customer: req.user._id,
        rating,
        category,
        message: message.trim()
      });

      return res.status(201).json({
        success: true,
        message: "Thank you. Your feedback has been submitted successfully.",
        feedback: {
          id: feedback._id,
          rating: feedback.rating,
          category: feedback.category,
          message: feedback.message,
          createdAt: feedback.createdAt
        }
      });
    } catch (error) {
      console.error("Customer feedback submission error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to submit feedback. Please try again."
      });
    }
  }
);

// =====================================
// GET CUSTOMER'S OWN NOTIFICATIONS
// =====================================

router.get("/notifications", async (req, res) => {
  try {
    const notifications = await Notification.find({
      customerId: req.user._id
    })
      .select(
        "type title message relatedBooking relatedPayment isRead readAt createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    const unreadCount = notifications.filter(
      (notification) => !notification.isRead
    ).length;

    return res.status(200).json({
      success: true,
      count: notifications.length,
      unreadCount,
      notifications
    });
  } catch (error) {
    console.error("Customer notifications error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch notifications."
    });
  }
});

// =====================================
// GET CUSTOMER NOTIFICATION PREFERENCES
// =====================================

router.get("/notifications/preferences", async (req, res) => {
  try {
    const savedPreferences = await NotificationPreference.findOne({
      customerId: req.user._id
    }).lean();

    const preferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES
    };

    if (savedPreferences) {
      NOTIFICATION_PREFERENCE_KEYS.forEach((key) => {
        if (typeof savedPreferences[key] === "boolean") {
          preferences[key] = savedPreferences[key];
        }
      });
    }

    return res.status(200).json({
      success: true,
      preferences
    });
  } catch (error) {
    console.error("Fetch notification preferences error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch notification preferences."
    });
  }
});

// =====================================
// UPDATE CUSTOMER NOTIFICATION PREFERENCES
// =====================================

router.put("/notifications/preferences", async (req, res) => {
  try {
    const updates = {};

    for (const key of NOTIFICATION_PREFERENCE_KEYS) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        if (typeof req.body[key] !== "boolean") {
          return res.status(400).json({
            success: false,
            message: `The ${key} notification preference must be true or false.`
          });
        }

        updates[key] = req.body[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one valid notification preference is required."
      });
    }

    const preferences = await NotificationPreference.findOneAndUpdate(
      {
        customerId: req.user._id
      },
      {
        $set: updates,
        $setOnInsert: {
          customerId: req.user._id
        }
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    ).lean();

    return res.status(200).json({
      success: true,
      message: "Notification preferences saved successfully.",
      preferences: {
        booking: preferences.booking,
        payment: preferences.payment,
        service: preferences.service,
        account: preferences.account
      }
    });
  } catch (error) {
    console.error("Update notification preferences error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save notification preferences."
    });
  }
});

// =====================================
// MARK ONE CUSTOMER NOTIFICATION AS READ
// =====================================

router.patch("/notifications/:id/read", async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        customerId: req.user._id
      },
      {
        $set: {
          isRead: true,
          readAt: new Date()
        }
      },
      {
        new: true,
        runValidators: true
      }
    ).select(
      "type title message relatedBooking relatedPayment isRead readAt createdAt"
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification
    });
  } catch (error) {
    console.error("Mark notification as read error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notification."
    });
  }
});

// =====================================
// MARK ALL CUSTOMER NOTIFICATIONS AS READ
// =====================================

router.patch("/notifications/read-all", async (req, res) => {
  try {
    const result = await Notification.updateMany(
      {
        customerId: req.user._id,
        isRead: false
      },
      {
        $set: {
          isRead: true,
          readAt: new Date()
        }
      }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    console.error("Mark all notifications as read error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notifications."
    });
  }
});

module.exports = router;
