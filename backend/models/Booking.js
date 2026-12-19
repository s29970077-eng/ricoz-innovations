
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    bookingId: {
      type: String,
      unique: true,
      trim: true
    },

    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    // Vendor assigned to handle this booking
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    farmer: {
      type: String,
      required: true,
      trim: true
    },

    farmerId: {
      type: String,
      required: true,
      trim: true
    },

    service: {
      type: String,
      required: true,
      trim: true
    },

    quantity: {
      type: Number,
      required: true,
      min: 0.01
    },

    // Unit selected from the active service record
    quantityUnit: {
      type: String,
      enum: ["kg", "quintal", "batch"],
      default: "kg"
    },

    crop: {
      type: String,
      default: ""
    },

    village: {
      type: String,
      required: true,
      trim: true
    },

    date: {
      type: String,
      required: true
    },

    assignedUnit: {
      type: String,
      default: ""
    },

    status: {
      type: String,
      enum: [
        "Pending",
        "Confirmed",
        "In Progress",
        "Completed",
        "Cancelled"
      ],
      default: "Pending"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Booking", bookingSchema);
