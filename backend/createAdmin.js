
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("./models/User");

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();

    if (!email || !process.env.ADMIN_PASSWORD || !process.env.ADMIN_NAME) {
      throw new Error("Admin details are missing from .env");
    }

    const existingAdmin = await User.findOne({ email });

    if (existingAdmin) {
      console.log("An account with this email already exists.");
      return;
    }

    const admin = new User({
      name: process.env.ADMIN_NAME,
      email,
      password: process.env.ADMIN_PASSWORD,
      role: "admin",
      assignedModules: ["all"],
      isActive: true
    });

    await admin.save();

    console.log("HarvestIQ Admin account created successfully!");
    console.log("Admin email:", email);

  } catch (error) {
    console.error("Admin creation failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();
