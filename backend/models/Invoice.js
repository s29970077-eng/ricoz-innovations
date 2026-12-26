
const mongoose = require("mongoose");

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      required: true,
      unique: true
    },

    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null
    },

    bookingId: {
      type: String,
      default: "",
      trim: true
    },

    service: {
      type: String,
      default: "",
      trim: true
    },

    customerName: {
      type: String,
      default: "",
      trim: true
    },

    customerEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true
    },

    issueDate: {
      type: Date,
      required: true,
      default: Date.now
    },

    amount: {
      type: Number,
      required: true,
      min: 0
    },

    currency: {
      type: String,
      required: true,
      default: "INR",
      trim: true,
      uppercase: true,
      match: /^[A-Z]{3}$/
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

    status: {
      type: String,
      enum: [
        "Pending",
        "Paid",
        "Failed",
        "Refunded",
        "Voided"
      ],
      default: "Pending"
    },

    reference: {
      type: String,
      default: "",
      trim: true
    }
  },
  {
    timestamps: true
  }
);

invoiceSchema.index({
  customer: 1,
  createdAt: -1
});

module.exports = mongoose.model("Invoice", invoiceSchema);
