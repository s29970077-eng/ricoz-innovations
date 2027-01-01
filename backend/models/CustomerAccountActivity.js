const mongoose = require("mongoose");

const customerAccountActivitySchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    action: {
      type: String,
      enum: [
        "name_changed",
        "email_changed",
        "password_changed",
        "password_reset",
        "profile_photo_changed"
      ],
      required: true
    },

    previousValue: {
      type: String,
      default: "",
      maxlength: 320
    },

    newValue: {
      type: String,
      default: "",
      maxlength: 320
    }
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false
    }
  }
);

customerAccountActivitySchema.index({
  customer: 1,
  createdAt: -1
});

module.exports = mongoose.model(
  "CustomerAccountActivity",
  customerAccountActivitySchema
);
