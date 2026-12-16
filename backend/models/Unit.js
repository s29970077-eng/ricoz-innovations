
const mongoose = require("mongoose");

const unitSchema = new mongoose.Schema(
  {
    unitId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },

    name: {
      type: String,
      required: true,
      trim: true
    },

    vehicleNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },

    unitType: {
      type: String,
      default: "Mobile Processing Unit",
      trim: true
    },

    capacity: {
      type: Number,
      default: 0,
      min: 0
    },

    capacityUnit: {
      type: String,
      default: "kg",
      trim: true
    },

    services: {
      type: [String],
      enum: [
        "Cleaning",
        "Grading",
        "Dehydration",
        "Cold Press Oil Extraction"
      ],
      default: []
    },

    status: {
      type: String,
      enum: [
        "Available",
        "Assigned",
        "On Route",
        "Processing",
        "Maintenance",
        "Inactive"
      ],
      default: "Available"
    },

    currentLocation: {
      village: { type: String, default: "" },
      district: { type: String, default: "" },
      state: { type: String, default: "Karnataka" },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null }
    },

    assignedVendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    assignedBooking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null
    },

    operatorName: {
      type: String,
      default: "",
      trim: true
    },

    contactNumber: {
      type: String,
      default: "",
      trim: true
    },

    lastServiceDate: {
      type: Date,
      default: null
    },

    notes: {
      type: String,
      default: "",
      trim: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Unit", unitSchema);
