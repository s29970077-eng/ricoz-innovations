
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  protect,
  allowRoles
} = require("../middleware/authMiddleware");

const Payment = require("../models/Payment");
const User = require("../models/User");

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

module.exports = router;
