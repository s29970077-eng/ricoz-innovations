
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

// =====================================
// MIDDLEWARE
// =====================================

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://ricoz-innovations.vercel.app",
  "https://ricoz-innovations-git-main-harvestiq1.vercel.app",
  "https://ricoz-innovations-2vkn5862x-harvestiq1.vercel.app"
];

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

app.use(express.json());

// =====================================
// API ROUTES
// =====================================

const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const farmersRoutes = require("./routes/farmersRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const vendorRoutes = require("./routes/vendorRoutes");
const customerRoutes = require("./routes/customerRoutes");
const unitRoutes = require("./routes/unitRoutes");
const processingRoutes = require("./routes/processingRoutes");
const paymentRoutes = require("./routes/paymentRoutes");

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
app.use("/api/units", unitRoutes);
app.use("/api/processing", processingRoutes);
app.use("/api/payments", paymentRoutes);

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
// MONGODB CONNECTION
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
