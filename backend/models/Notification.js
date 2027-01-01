const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    type: {
      type: String,
      enum: ["booking", "payment", "service", "account"],
      required: true
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000
    },

    relatedBooking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null
    },

    relatedPayment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null
    },

    isRead: {
      type: Boolean,
      default: false
    },

    readAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

notificationSchema.index({
  customerId: 1,
  createdAt: -1
});

notificationSchema.index(
  { relatedPayment: 1 },
  {
    unique: true,
    partialFilterExpression: {
      type: "payment",
      relatedPayment: { $type: "objectId" }
    },
    name: "unique_payment_notification_per_payment"
  }
);
module.exports = mongoose.model(
  "Notification",
  notificationSchema
);
