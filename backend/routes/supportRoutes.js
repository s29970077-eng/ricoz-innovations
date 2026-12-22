const express = require("express");
const mongoose = require("mongoose");
const SupportTicket = require("../models/SupportTicket");
const {
  protect,
  allowRoles,
  moduleAccess,
} = require("../middleware/authMiddleware");

const router = express.Router();

const categories = ["Booking", "Payment", "Processing", "Account", "Other"];
const priorities = ["Low", "Medium", "High", "Urgent"];
const statuses = ["Open", "In Progress", "Resolved", "Closed"];

function validateMessage(value) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 3000;
}

function staffOrAdmin(req, res, next) {
  if (req.user.role === "admin") return next();
  return moduleAccess("support")(req, res, next);
}

function supportPermission(action) {
  return (req, res, next) => {
    if (req.user.role === "admin") return next();
    return require("../middleware/authMiddleware")
      .modulePermission("support", action)(req, res, next);
  };
}

// CUSTOMER: create a ticket. Customer identity comes from the JWT.
router.post(
  "/customer",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const { subject, description, category, priority } = req.body;

      if (typeof subject !== "string" || subject.trim().length < 3 || subject.trim().length > 150) {
        return res.status(400).json({ success: false, message: "Subject must be between 3 and 150 characters." });
      }

      if (!validateMessage(description)) {
        return res.status(400).json({ success: false, message: "Description is required and must be under 3000 characters." });
      }

      if (category && !categories.includes(category)) {
        return res.status(400).json({ success: false, message: "Invalid ticket category." });
      }

      const ticket = await SupportTicket.create({
        ticketNumber: `HIQ-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
        customer: req.user._id,
        subject: subject.trim(),
        description: description.trim(),
        category: category || "Other",
        priority: "Medium",
        status: "Open",
        messages: [{
          sender: req.user._id,
          senderRole: "customer",
          message: description.trim()
        }]
      });

      return res.status(201).json({
        success: true,
        message: "Support ticket created.",
        ticket
      });
    } catch (error) {
      console.error("Create support ticket:", error);
      return res.status(500).json({ success: false, message: "Unable to create support ticket." });
    }
  }
);

// CUSTOMER: only their own tickets.
router.get(
  "/customer/mine",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const tickets = await SupportTicket.find({ customer: req.user._id })
        .sort({ updatedAt: -1 })
        .populate("assignedTo", "name email")
        .populate("messages.sender", "name role");

      return res.json({ success: true, tickets });
    } catch (error) {
      console.error("Customer support tickets:", error);
      return res.status(500).json({ success: false, message: "Unable to load support tickets." });
    }
  }
);

// CUSTOMER: reply only to their own ticket.
router.post(
  "/customer/:id/replies",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Invalid ticket ID." });
      }

      if (!validateMessage(req.body.message)) {
        return res.status(400).json({ success: false, message: "Reply is required and must be under 3000 characters." });
      }

      const ticket = await SupportTicket.findOne({
        _id: req.params.id,
        customer: req.user._id
      });

      if (!ticket) {
        return res.status(404).json({ success: false, message: "Ticket not found." });
      }

      if (["Resolved", "Closed"].includes(ticket.status)) {
        return res.status(400).json({ success: false, message: "This ticket is closed for replies." });
      }

      ticket.messages.push({
        sender: req.user._id,
        senderRole: "customer",
        message: req.body.message.trim()
      });

      await ticket.save();

      return res.json({ success: true, message: "Reply added.", ticket });
    } catch (error) {
      console.error("Customer ticket reply:", error);
      return res.status(500).json({ success: false, message: "Unable to add reply." });
    }
  }
);

// ADMIN / AUTHORIZED STAFF: view all tickets.
router.get(
  "/",
  protect,
  staffOrAdmin,
  supportPermission("view"),
  async (req, res) => {
    try {
      const tickets = await SupportTicket.find()
        .sort({ updatedAt: -1 })
        .populate("customer", "name email")
        .populate("assignedTo", "name email")
        .populate("messages.sender", "name role");

      return res.json({ success: true, tickets });
    } catch (error) {
      console.error("Admin support tickets:", error);
      return res.status(500).json({ success: false, message: "Unable to load tickets." });
    }
  }
);

// ADMIN / AUTHORIZED STAFF: update ticket status, priority or assignee.
router.patch(
  "/:id",
  protect,
  staffOrAdmin,
  supportPermission("edit"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Invalid ticket ID." });
      }

      const allowed = ["status", "priority", "assignedTo"];
      const updates = Object.keys(req.body || {});

      if (!updates.length || updates.some(key => !allowed.includes(key))) {
        return res.status(400).json({ success: false, message: "Only status, priority and assignedTo can be updated." });
      }

      const ticket = await SupportTicket.findById(req.params.id);

      if (!ticket) {
        return res.status(404).json({ success: false, message: "Ticket not found." });
      }

      if (req.body.status !== undefined) {
        if (!statuses.includes(req.body.status)) {
          return res.status(400).json({ success: false, message: "Invalid ticket status." });
        }
        ticket.status = req.body.status;
      }

      if (req.body.priority !== undefined) {
        if (!priorities.includes(req.body.priority)) {
          return res.status(400).json({ success: false, message: "Invalid ticket priority." });
        }
        ticket.priority = req.body.priority;
      }

      if (req.body.assignedTo !== undefined) {
        if (req.body.assignedTo === null || req.body.assignedTo === "") {
          ticket.assignedTo = null;
        } else {
          if (!mongoose.isValidObjectId(req.body.assignedTo)) {
            return res.status(400).json({ success: false, message: "Invalid assignee." });
          }

          const User = require("../models/User");
          const assignee = await User.findOne({
            _id: req.body.assignedTo,
            role: { $in: ["admin", "staff"] },
            isActive: true
          });

          if (!assignee) {
            return res.status(400).json({ success: false, message: "Assignee must be an active admin or staff member." });
          }

          ticket.assignedTo = assignee._id;
        }
      }

      await ticket.save();
      await ticket.populate([
        { path: "customer", select: "name email" },
        { path: "assignedTo", select: "name email" },
        { path: "messages.sender", select: "name role" }
      ]);

      return res.json({ success: true, message: "Ticket updated.", ticket });
    } catch (error) {
      console.error("Update support ticket:", error);
      return res.status(500).json({ success: false, message: "Unable to update ticket." });
    }
  }
);

// ADMIN / AUTHORIZED STAFF: reply to a ticket.
router.post(
  "/:id/replies",
  protect,
  staffOrAdmin,
  supportPermission("add"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ success: false, message: "Invalid ticket ID." });
      }

      if (!validateMessage(req.body.message)) {
        return res.status(400).json({ success: false, message: "Reply is required and must be under 3000 characters." });
      }

      const ticket = await SupportTicket.findById(req.params.id);

      if (!ticket) {
        return res.status(404).json({ success: false, message: "Ticket not found." });
      }

      if (["Resolved", "Closed"].includes(ticket.status)) {
        return res.status(400).json({ success: false, message: "This ticket is closed for replies." });
      }

      ticket.messages.push({
        sender: req.user._id,
        senderRole: req.user.role,
        message: req.body.message.trim()
      });

      if (ticket.status === "Open") ticket.status = "In Progress";

      await ticket.save();

      return res.json({ success: true, message: "Reply added.", ticket });
    } catch (error) {
      console.error("Staff ticket reply:", error);
      return res.status(500).json({ success: false, message: "Unable to add reply." });
    }
  }
);

module.exports = router;
