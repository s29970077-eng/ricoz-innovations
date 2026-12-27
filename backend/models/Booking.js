
const mongoose = require("mongoose");

const farmLocationSchema = new mongoose.Schema(
  {
    farmName: { type: String, default: "", trim: true },
    state: { type: String, default: "", trim: true },
    district: { type: String, default: "", trim: true },
    village: { type: String, default: "", trim: true },
    pinCode: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    landmark: { type: String, default: "", trim: true },
    directions: { type: String, default: "", trim: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    mapsLink: { type: String, default: "", trim: true }
  },
  { _id: false }
);

const customerRequestSchema = new mongoose.Schema(
  {
    requestType: {
      type: String,
      enum: ["Change", "Cancellation"],
      required: true
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000
    },
    status: {
      type: String,
      enum: ["Pending", "Reviewed", "Approved", "Rejected"],
      default: "Pending"
    },
    requestedAt: {
      type: Date,
      default: Date.now
    },
    reviewedAt: {
      type: Date,
      default: null
    },
    adminNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000
    }
  },
  { _id: true }
);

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

    farmLocation: {
      type: farmLocationSchema,
      default: () => ({})
    },

    // Customer-selected payment preference.
    paymentMethod: {
      type: String,
      enum: ["UPI", "Card", "Cash on Delivery"],
      default: null
    },

    // A customer cannot mark a booking as paid.
    // Payment must be confirmed by an authorized process.
    paymentStatus: {
      type: String,
      enum: ["Pending", "Paid", "Failed"],
      default: "Pending"
    },

    customerRequests: {
      type: [customerRequestSchema],
      default: []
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
