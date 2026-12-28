
const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  senderRole: {
    type: String,
    enum: ["admin", "staff", "customer", "vendor"],
    required: true
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 3000
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const supportTicketSchema = new mongoose.Schema({
  ticketNumber: {
    type: String,
    unique: true,
    required: true
  },

  // Customer or Vendor who raised the ticket.
  requesterRole: {
    type: String,
    enum: ["customer", "vendor"],
    default: "customer",
    index: true
  },

  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true
  },

  vendor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true
  },

  subject: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150
  },

  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 3000
  },

  category: {
    type: String,
    enum: ["Booking", "Payment", "Processing", "Account", "Other"],
    default: "Other"
  },

  priority: {
    type: String,
    enum: ["Low", "Medium", "High", "Urgent"],
    default: "Medium"
  },

  status: {
    type: String,
    enum: ["Open", "In Progress", "Resolved", "Closed"],
    default: "Open"
  },

  // Staff member responsible for handling this ticket.
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true
  },

  // Admin receives a ticket only after Staff explicitly escalates it.
  escalatedToAdmin: {
    type: Boolean,
    default: false,
    index: true
  },

  escalatedAt: {
    type: Date,
    default: null
  },

  escalatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },

  escalationReason: {
    type: String,
    trim: true,
    maxlength: 1000,
    default: ""
  },

  messages: [messageSchema]
}, {
  timestamps: true
});

// Validate that a ticket belongs to the correct requester type.
supportTicketSchema.pre("validate", function () {
  if (this.requesterRole === "customer" && !this.customer) {
    throw new Error("Customer is required for a customer support ticket.");
  }

  if (this.requesterRole === "vendor" && !this.vendor) {
    throw new Error("Vendor is required for a vendor support ticket.");
  }
});

module.exports = mongoose.model("SupportTicket", supportTicketSchema);
