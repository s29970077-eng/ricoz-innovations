
const express = require("express");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");
const {
  sendEmailChangeOtp,
  sendCustomerWelcomeEmail
} = require("../utils/emailService");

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

    const existingUser = await User.findOne({ email: normalizedEmail });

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
try {
  await sendCustomerWelcomeEmail(user.email, user.name);
  console.log("Customer welcome email sent.");
} catch (emailError) {
  console.error("Customer welcome email failed:", emailError.message);
}

    return res.status(201).json({
      success: true,
      message: "Customer account created successfully",
      token: generateToken(user),
      user: formatUser(user)
    });
  } catch (error) {
    console.error("Customer registration error:", error.message);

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

    const existingUser = await User.findOne({ email: normalizedEmail });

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
    console.error("Vendor registration error:", error.message);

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

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    if (
      user.role === "vendor" &&
      user.vendorApprovalStatus !== "approved"
    ) {
      return res.status(403).json({
        success: false,
        message: "Your vendor account is awaiting Super Admin approval."
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Contact the administrator."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token: generateToken(user),
      user: formatUser(user)
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error.message);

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
    console.error("Session verification error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to verify user session"
    });
  }
});

// =====================================
// REQUEST EMAIL CHANGE OTP
// =====================================

router.post("/email/change/request", protect, async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address."
      });
    }

    if (email === req.user.email.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: "This is already your registered email."
      });
    }

    const existing = await User.findOne({ email });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered."
      });
    }

    const user = await User.findById(req.user._id).select(
      "+pendingEmail +emailChangeOtpHash +emailChangeOtpExpires +emailChangeOtpAttempts"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found."
      });
    }

    if (
      user.emailChangeOtpExpires &&
      user.emailChangeOtpExpires > new Date()
    ) {
      return res.status(429).json({
        success: false,
        message: "An OTP is already active. Please wait until it expires."
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    const otpHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    // Send before saving so a failed email does not create an unusable OTP.
    await sendEmailChangeOtp(email, otp);

    user.pendingEmail = email;
    user.emailChangeOtpHash = otpHash;
    user.emailChangeOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
    user.emailChangeOtpAttempts = 0;

    await user.save();

    return res.json({
      success: true,
      message: "Verification code sent to your new email address."
    });
  } catch (error) {
    console.error("Email change request failed:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to send verification email."
    });
  }
});

// =====================================
// VERIFY EMAIL CHANGE OTP
// =====================================

router.post("/email/change/verify", protect, async (req, res) => {
  try {
    const otp = String(req.body.otp || "").trim();

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid six-digit OTP."
      });
    }

    const user = await User.findById(req.user._id).select(
      "+pendingEmail +emailChangeOtpHash +emailChangeOtpExpires +emailChangeOtpAttempts"
    );

    if (
      !user ||
      !user.pendingEmail ||
      !user.emailChangeOtpHash ||
      !user.emailChangeOtpExpires ||
      user.emailChangeOtpExpires <= new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: "OTP is missing or expired. Request a new one."
      });
    }

    if (user.emailChangeOtpAttempts >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Request a new OTP."
      });
    }

    user.emailChangeOtpAttempts += 1;

    const submittedHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    const valid = crypto.timingSafeEqual(
      Buffer.from(submittedHash, "hex"),
      Buffer.from(user.emailChangeOtpHash, "hex")
    );

    if (!valid) {
      await user.save();

      return res.status(400).json({
        success: false,
        message: "Incorrect verification code."
      });
    }

    const duplicate = await User.findOne({
      email: user.pendingEmail,
      _id: { $ne: user._id }
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered."
      });
    }

    user.email = user.pendingEmail;
    user.pendingEmail = null;
    user.emailChangeOtpHash = null;
    user.emailChangeOtpExpires = null;
    user.emailChangeOtpAttempts = 0;

    await user.save();

    return res.json({
      success: true,
      message: "Email address updated successfully.",
      user: formatUser(user)
    });
  } catch (error) {
    console.error("Email verification failed:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This email is already registered."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to verify email address."
    });
  }
});

module.exports = router;
