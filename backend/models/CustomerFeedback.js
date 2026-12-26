
const mongoose = require("mongoose");

const customerFeedbackSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },

    category: {
      type: String,
      required: true,
      enum: [
        "Overall Experience",
        "Booking Experience",
        "Service Quality",
        "Payment Experience",
        "Website Experience",
        "Other"
      ]
    },

    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000
    }
  },
  {
    timestamps: true
  }
);

customerFeedbackSchema.index({
  customer: 1,
  createdAt: -1
});

module.exports = mongoose.model(
  "CustomerFeedback",
  customerFeedbackSchema
);
