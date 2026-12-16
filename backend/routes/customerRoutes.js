
const express = require("express");
const { protect, allowRoles } = require("../middleware/authMiddleware");

const router = express.Router();

// Only authenticated customers can access these routes
router.use(protect, allowRoles("customer"));

// =====================================
// GET CUSTOMER PROFILE
// =====================================
router.get("/profile", async (req, res) => {
  try {
    const customer = req.user;

    res.status(200).json({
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

    res.status(500).json({
      success: false,
      message: "Unable to fetch customer profile"
    });
  }
});

module.exports = router;
