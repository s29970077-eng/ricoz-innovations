const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  protect,
  allowRoles
} = require("../middleware/authMiddleware");

const Payment = require("../models/Payment");
const User = require("../models/User");
const Notification = require("../models/Notification");
const NotificationPreference = require("../models/NotificationPreference");
const CustomerFeedback = require("../models/CustomerFeedback");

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

    customer.name = name.trim();
    await customer.save();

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
