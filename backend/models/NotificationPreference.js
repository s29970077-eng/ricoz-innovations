
const mongoose = require("mongoose");

const notificationPreferenceSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true
    },

    booking: {
      type: Boolean,
      default: true
    },

    payment: {
      type: Boolean,
      default: true
    },

    service: {
      type: Boolean,
      default: true
    },

    account: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model(
  "NotificationPreference",
  notificationPreferenceSchema
);
