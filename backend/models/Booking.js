
const mongoose = require("mongoose");

function isValidBookingDate(value) {
  if (typeof value !== "string") return false;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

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

    idempotencyKey: {
      type: String,
      trim: true,
      default: undefined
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

    date: {
      type: String,
      required: true,
      validate: {
        validator: isValidBookingDate,
        message: "Booking date must be a valid YYYY-MM-DD date."
      }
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

// Prevent duplicate customer requests while allowing separate bookings.
bookingSchema.index(
  { customerId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      idempotencyKey: { $type: "string" }
    }
  }
);

module.exports = mongoose.model("Booking", bookingSchema);
