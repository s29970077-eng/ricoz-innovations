const express = require("express");
const {
  protect,
  allowRoles
} = require("../middleware/authMiddleware");

const Payment = require("../models/Payment");

const router = express.Router();

// Only authenticated customers can access these routes.
router.use(protect, allowRoles("customer"));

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
