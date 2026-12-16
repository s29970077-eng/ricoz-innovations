
const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// =====================================
// GENERATE AUTHENTICATION TOKEN
// =====================================

const generateToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    {
      id: user._id,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
};

// =====================================
// FORMAT USER RESPONSE
// =====================================

const formatUser = (user) => {
  let permissions = {};

  if (user.permissions instanceof Map) {
    permissions = Object.fromEntries(user.permissions);
  } else if (user.permissions?.toObject) {
    permissions = user.permissions.toObject();
  } else {
    permissions = user.permissions || {};
  }

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    staffRole: user.staffRole || null,
    assignedModules: user.assignedModules || [],
    permissions,
    vendorApprovalStatus: user.vendorApprovalStatus || null,
    isActive: user.isActive
  };
};

// =====================================
// CUSTOMER REGISTRATION
// =====================================

router.post("/register/customer", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters"
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists"
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: "customer",
      isActive: true
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: "Customer account created successfully",
      token,
      user: formatUser(user)
    });
  } catch (error) {
    console.error("Customer registration error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to register customer"
    });
  }
});

// =====================================
// VENDOR SELF-REGISTRATION
// =====================================

router.post("/register/vendor", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters"
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists"
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: "vendor",
      vendorApprovalStatus: "pending",
      isActive: false
    });

    return res.status(201).json({
      success: true,
      message: "Vendor registration submitted. Await Super Admin approval.",
      user: formatUser(user)
    });
  } catch (error) {
    console.error("Vendor registration error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to register vendor"
    });
  }
});

// =====================================
// LOGIN API - ALL ROLES
// =====================================

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim()
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    // Vendor approval check
    if (
      user.role === "vendor" &&
      user.vendorApprovalStatus !== "approved"
    ) {
      return res.status(403).json({
        success: false,
        message: "Your vendor account is awaiting Super Admin approval."
      });
    }

    // Account activation check
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Contact the administrator."
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: formatUser(user)
    });
  } catch (error) {
    console.error("LOGIN ERROR DETAILS:", error.stack || error);
    return res.status(500).json({
      success: false,
      message: "Server error during login"
    });
  }
});

// =====================================
// VERIFY CURRENT LOGGED-IN USER
// =====================================

router.get("/me", protect, async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: formatUser(req.user)
    });
  } catch (error) {
    console.error("Session verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify user session"
    });
  }
});

module.exports = router;
