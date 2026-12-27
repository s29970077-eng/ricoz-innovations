
const express = require("express");

const Invoice = require("../models/Invoice");
const {
  protect,
  allowRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect, allowRoles("customer"));

// Get only the signed-in customer's invoices.
router.get("/", async (req, res) => {
  try {
    const invoices = await Invoice.find({
      customer: req.user._id
    })
      .populate("payment", "paymentId transactionId paymentDate paymentMethod status")
      .populate("booking", "bookingId service date")
      .sort({ issueDate: -1, createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: invoices.length,
      invoices
    });
  } catch (error) {
    console.error("Customer invoices error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch invoices."
    });
  }
});

// Get one invoice, but only if it belongs to the signed-in customer.
router.get("/:id", async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      customer: req.user._id
    })
      .populate("payment", "paymentId transactionId paymentDate paymentMethod status")
      .populate("booking", "bookingId service date")
      .lean();

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found."
      });
    }

    return res.status(200).json({
      success: true,
      invoice
    });
  } catch (error) {
    console.error("Customer invoice details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch invoice details."
    });
  }
});

module.exports = router;
