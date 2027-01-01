
const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    paymentId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },

    gateway: {
      type: String,
      enum: ["Manual", "Razorpay"],
      default: "Manual",
      index: true
    },

    gatewayOrderId: {
      type: String,
      default: "",
      trim: true
    },

    gatewayPaymentId: {
      type: String,
      default: "",
      trim: true
    },

    gatewaySignatureVerified: {
      type: Boolean,
      default: false
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    farmer: {
      type: String,
      default: "",
      trim: true
    },

    amount: {
      type: Number,
      required: true,
      min: 0.01
    },

    currency: {
      type: String,
      default: "INR"
    },

    paymentMethod: {
      type: String,
      enum: [
        "Cash",
        "UPI",
        "Card",
        "Bank Transfer",
        "Other"
      ],
      default: "UPI"
    },

    transactionId: {
      type: String,
      default: "",
      trim: true
    },

    status: {
      type: String,
      enum: [
        "Pending",
        "Completed",
        "Failed",
        "Refunded"
      ],
      default: "Pending"
    },

    paymentDate: {
      type: Date,
      default: null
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

paymentSchema.index({ gatewayOrderId: 1 }, { unique: true, partialFilterExpression: { gatewayOrderId: { $type: "string", $gt: "" } } });

module.exports = mongoose.model("Payment", paymentSchema);
