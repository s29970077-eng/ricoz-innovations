
require("dotenv").config({
  override: process.env.NODE_ENV !== "production"
});

// Local development DNS fix
if (process.env.NODE_ENV !== "production") {
  require("dns").setServers(["8.8.8.8", "8.8.4.4"]);
}

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const app = express();

app.set("trust proxy", 1);

app.use(helmet());

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://ricoz-innovations.vercel.app",
  "https://ricoz-innovations-git-main-harvestiq1.vercel.app",
  "https://ricoz-innovations-2vkn5862x-harvestiq1.vercel.app"
];

app.use(
  cors({
    origin: [
      "http://localhost:4173",
      "http://127.0.0.1:4173",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "https://ricoz-innovations.vercel.app",
      "https://ricoz-innovations-git-main-harvestiq1.vercel.app",
      "https://ricoz-innovations-2vkn5862x-harvestiq1.vercel.app",
      "https://ricoz-innovations-git-feature-customer-portal-ui-harvestiq1.vercel.app"
    ],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Idempotency-Key"
    ]
  })
);

app.use(express.json({ limit: "1mb" }));

// =====================================
// RATE LIMITERS
// =====================================

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication requests. Please try again later."
  }
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes."
  }
});

const emailOtpRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many email OTP requests. Please try again after 15 minutes."
  }
});

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password reset requests. Please try again later."
  }
});
app.use("/api/auth", authLimiter);
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth/email/change/request", emailOtpRequestLimiter);
app.use("/api/auth/forgot-password", passwordResetLimiter);

// =====================================
// ROUTE IMPORTS
// =====================================

const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const farmersRoutes = require("./routes/farmersRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const vendorRoutes = require("./routes/vendorRoutes");
const customerRoutes = require("./routes/customerRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");
const unitRoutes = require("./routes/unitRoutes");
const processingRoutes = require("./routes/processingRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const supportRoutes = require("./routes/supportRoutes");
const aiAssistantRoutes = require("./routes/aiAssistantRoutes");
const websiteCMSRoutes = require("./routes/websiteCMSRoutes");
const careerRoutes = require("./routes/careerRoutes");
const enquiryRoutes = require("./routes/enquiryRoutes");

// =====================================
// REGISTER API ROUTES
// =====================================

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/farmers", farmersRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/vendor", vendorRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/customer/invoices", invoiceRoutes);
app.use("/api/units", unitRoutes);
app.use("/api/processing", processingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/ai-assistant", aiAssistantRoutes);
app.use("/api/website-cms", websiteCMSRoutes);
app.use("/api/careers", careerRoutes);
app.use("/api/enquiries", enquiryRoutes);

// =====================================
// HOME ROUTE
// =====================================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    application: "HarvestIQ",
    message: "HarvestIQ Backend is running!"
  });
});

// =====================================
// HEALTH CHECK
// =====================================

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    application: "HarvestIQ",
    server: "Running",
    database:
      mongoose.connection.readyState === 1
        ? "Connected"
        : "Disconnected",
    databaseState: mongoose.connection.readyState
  });
});

// =====================================
// NOT FOUND HANDLER
// =====================================

app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: "Requested resource was not found."
  });
});

// =====================================
// CENTRAL ERROR HANDLER
// =====================================

app.use((error, req, res, next) => {
  console.error("API Error:", {
    method: req.method,
    path: req.originalUrl,
    message: error.message
  });

  if (res.headersSent) {
    return next(error);
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body."
    });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body is too large."
    });
  }

  return res.status(500).json({
    success: false,
    message: "An unexpected server error occurred."
  });
});
// =====================================
// DATABASE CONNECTION
// =====================================

async function connectDB() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing");
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000
  });

  console.log("MongoDB connected successfully!");
}

// =====================================
// START SERVER
// =====================================

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`HarvestIQ backend running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Backend startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
