
const mongoose = require("mongoose");

const processingJobSchema = new mongoose.Schema(
  {
    jobId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },

    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null
    },

    farmer: {
      type: String,
      required: true,
      trim: true
    },

    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    unit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Unit",
      default: null
    },

    serviceType: {
      type: String,
      required: true,
      enum: [
        "Cleaning",
        "Grading",
        "Dehydration",
        "Cold Press Oil Extraction"
      ]
    },

    crop: {
      type: String,
      default: "",
      trim: true
    },

    seedQuantity: {
      type: Number,
      required: true,
      min: 0
    },

    quantityUnit: {
      type: String,
      default: "kg",
      trim: true
    },

    oilExtracted: {
      type: Number,
      default: 0,
      min: 0
    },

    processingDate: {
      type: Date,
      default: Date.now
    },

    completionDate: {
      type: Date,
      default: null
    },

    status: {
      type: String,
      enum: [
        "Pending",
        "In Progress",
        "Completed",
        "Cancelled"
      ],
      default: "Pending"
    },

    notes: {
      type: String,
      default: "",
      trim: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model(
  "ProcessingJob",
  processingJobSchema
);
