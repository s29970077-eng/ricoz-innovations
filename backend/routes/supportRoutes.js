const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");

const SupportTicket = require("../models/SupportTicket");
const User = require("../models/User");

const {
  protect,
  allowRoles,
  moduleAccess,
  modulePermission
} = require("../middleware/authMiddleware");

const router = express.Router();

const categories = [
  "Booking",
  "Payment",
  "Processing",
  "Account",
  "Other"
];

const priorities = ["Low", "Medium", "High", "Urgent"];

const statuses = [
  "Open",
  "In Progress",
  "Resolved",
  "Closed"
];

function validateMessage(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= 3000
  );
}

function validateSubject(value) {
  return (
    typeof value === "string" &&
    value.trim().length >= 3 &&
    value.trim().length <= 150
  );
}

function isValidTicketId(id) {
  return mongoose.isValidObjectId(id);
}

function createTicketNumber() {
  return `HIQ-${Date.now()}-${crypto
    .randomBytes(8)
    .toString("hex")
    .toUpperCase()}`;
}

function handleError(res, error, operation) {
  console.error(`${operation}:`, error);

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A duplicate record was detected. Please retry."
    });
  }

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide valid support ticket details."
    });
  }

  return res.status(500).json({
    success: false,
    message: "Unable to complete the support request."
  });
}

function staffOrAdmin(req, res, next) {
  if (req.user?.role === "admin") {
    return next();
  }

  return moduleAccess("support")(req, res, next);
}

function supportPermission(action) {
  return (req, res, next) => {
    if (req.user?.role === "admin") {
      return next();
    }

    return modulePermission("support", action)(req, res, next);
  };
}

async function populateTicket(ticket) {
  await ticket.populate([
    { path: "customer", select: "name email" },
    { path: "vendor", select: "name email" },
    { path: "assignedTo", select: "name email" },
    { path: "escalatedBy", select: "name email" },
    { path: "messages.sender", select: "name role" }
  ]);

  return ticket;
}

// Find an active Staff member who:
// 1. Has the Support module assigned.
// 2. Has permission to view Support tickets.
async function findSupportAssignee() {
  const staffMembers = await User.find({
    role: "staff",
    isActive: true,
    assignedModules: "support"
  });

  return (
    staffMembers.find((staff) => {
      const permissions = staff.permissions;

      const supportPermissions =
        permissions?.get?.("support") ||
        permissions?.support;

      return supportPermissions?.view === true;
    }) || null
  );
}

// Build a ticket filter that prevents Admin from accessing
// non-escalated tickets.
function visibleTicketFilter(req, ticketId) {
  const filter = { _id: ticketId };

  if (req.user?.role === "admin") {
    filter.escalatedToAdmin = true;
  }

  return filter;
}

// =====================================
// CREATE CUSTOMER OR VENDOR TICKET
// =====================================
function createRequesterTicket(requesterRole) {
  return async (req, res) => {
    try {
      const body = req.body || {};

      const {
        subject,
        description,
        category
      } = body;

      // Requesters cannot choose their own priority.
      if (Object.prototype.hasOwnProperty.call(body, "priority")) {
        return res.status(400).json({
          success: false,
          message: "Ticket priority is assigned by the support team."
        });
      }

      if (!validateSubject(subject)) {
        return res.status(400).json({
          success: false,
          message: "Subject must be between 3 and 150 characters."
        });
      }

      if (!validateMessage(description)) {
        return res.status(400).json({
          success: false,
          message:
            "Description is required and must not exceed 3000 characters."
        });
      }

      if (
        category !== undefined &&
        !categories.includes(category)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid ticket category."
        });
      }

      // Tickets are assigned to eligible Support Staff.
      // If no eligible Staff member exists, the ticket remains
      // unassigned in the Staff queue. It is NOT sent to Admin.
      const assignedStaff = await findSupportAssignee();

      const ownership =
        requesterRole === "customer"
          ? {
              customer: req.user._id,
              vendor: null
            }
          : {
              customer: null,
              vendor: req.user._id
            };

      const ticket = await SupportTicket.create({
        ticketNumber: createTicketNumber(),
        requesterRole,
        ...ownership,
        subject: subject.trim(),
        description: description.trim(),
        category: category || "Other",
        priority: "Medium",
        status: "Open",
        assignedTo: assignedStaff?._id || null,
        escalatedToAdmin: false,
        messages: [
          {
            sender: req.user._id,
            senderRole: requesterRole,
            message: description.trim()
          }
        ]
      });

      return res.status(201).json({
        success: true,
        message: assignedStaff
          ? "Support ticket created and assigned to Staff."
          : "Support ticket created and added to the Staff queue.",
        ticket
      });
    } catch (error) {
      return handleError(
        res,
        error,
        `Create ${requesterRole} support ticket`
      );
    }
  };
}

// =====================================
// CUSTOMER: CREATE SUPPORT TICKET
// =====================================
router.post(
  "/customer",
  protect,
  allowRoles("customer"),
  createRequesterTicket("customer")
);

// =====================================
// VENDOR: CREATE SUPPORT TICKET
// =====================================
router.post(
  "/vendor",
  protect,
  allowRoles("vendor"),
  createRequesterTicket("vendor")
);

// =====================================
// CUSTOMER: VIEW OWN TICKETS
// =====================================
router.get(
  "/customer/mine",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const tickets = await SupportTicket.find({
        customer: req.user._id
      })
        .sort({ updatedAt: -1 })
        .populate("assignedTo", "name email")
        .populate("messages.sender", "name role");

      return res.status(200).json({
        success: true,
        count: tickets.length,
        tickets
      });
    } catch (error) {
      return handleError(res, error, "Customer support tickets");
    }
  }
);

// =====================================
// VENDOR: VIEW OWN TICKETS
// =====================================
router.get(
  "/vendor/mine",
  protect,
  allowRoles("vendor"),
  async (req, res) => {
    try {
      const tickets = await SupportTicket.find({
        vendor: req.user._id
      })
        .sort({ updatedAt: -1 })
        .populate("assignedTo", "name email")
        .populate("messages.sender", "name role");

      return res.status(200).json({
        success: true,
        count: tickets.length,
        tickets
      });
    } catch (error) {
      return handleError(res, error, "Vendor support tickets");
    }
  }
);

// =====================================
// CUSTOMER: REPLY TO OWN TICKET
// =====================================
router.post(
  "/customer/:id/replies",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      if (!isValidTicketId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid ticket ID."
        });
      }

      const message = req.body?.message;

      if (!validateMessage(message)) {
        return res.status(400).json({
          success: false,
          message:
            "Reply is required and must not exceed 3000 characters."
        });
      }

      const ticket = await SupportTicket.findOne({
        _id: req.params.id,
        customer: req.user._id
      });

      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: "Ticket not found."
        });
      }

      if (["Resolved", "Closed"].includes(ticket.status)) {
        return res.status(400).json({
          success: false,
          message: "This ticket is closed for replies."
        });
      }

      ticket.messages.push({
        sender: req.user._id,
        senderRole: "customer",
        message: message.trim()
      });

      await ticket.save();
      await populateTicket(ticket);

      return res.status(200).json({
        success: true,
        message: "Reply added.",
        ticket
      });
    } catch (error) {
      return handleError(res, error, "Customer ticket reply");
    }
  }
);

// =====================================
// VENDOR: REPLY TO OWN TICKET
// =====================================
router.post(
  "/vendor/:id/replies",
  protect,
  allowRoles("vendor"),
  async (req, res) => {
    try {
      if (!isValidTicketId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid ticket ID."
        });
      }

      const message = req.body?.message;

      if (!validateMessage(message)) {
        return res.status(400).json({
          success: false,
          message:
            "Reply is required and must not exceed 3000 characters."
        });
      }

      const ticket = await SupportTicket.findOne({
        _id: req.params.id,
        vendor: req.user._id
      });

      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: "Ticket not found."
        });
      }

      if (["Resolved", "Closed"].includes(ticket.status)) {
        return res.status(400).json({
          success: false,
          message: "This ticket is closed for replies."
        });
      }

      ticket.messages.push({
        sender: req.user._id,
        senderRole: "vendor",
        message: message.trim()
      });

      await ticket.save();
      await populateTicket(ticket);

      return res.status(200).json({
        success: true,
        message: "Reply added.",
        ticket
      });
    } catch (error) {
      return handleError(res, error, "Vendor ticket reply");
    }
  }
);

// =====================================
// STAFF / ADMIN: VIEW SUPPORT TICKETS
// =====================================
router.get(
  "/",
  protect,
  staffOrAdmin,
  supportPermission("view"),
  async (req, res) => {
    try {
      // Staff sees the whole Staff queue.
      // Admin sees only explicitly escalated tickets.
      const filter =
        req.user.role === "admin"
          ? { escalatedToAdmin: true }
          : {};

      const tickets = await SupportTicket.find(filter)
        .sort({ updatedAt: -1 })
        .populate("customer", "name email")
        .populate("vendor", "name email")
        .populate("assignedTo", "name email")
        .populate("escalatedBy", "name email")
        .populate("messages.sender", "name role");

      return res.status(200).json({
        success: true,
        count: tickets.length,
        tickets
      });
    } catch (error) {
      return handleError(res, error, "Staff/Admin support tickets");
    }
  }
);

// =====================================
// STAFF: ESCALATE HIGH-PRIORITY TICKET
// =====================================
router.post(
  "/:id/escalate",
  protect,
  allowRoles("staff"),
  moduleAccess("support"),
  modulePermission("support", "edit"),
  async (req, res) => {
    try {
      if (!isValidTicketId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid ticket ID."
        });
      }

      const body = req.body || {};

      // The UI must explicitly ask the Staff member to confirm.
      if (body.confirm !== true) {
        return res.status(400).json({
          success: false,
          message: "Admin escalation requires explicit confirmation."
        });
      }

      if (
        body.reason !== undefined &&
        (
          typeof body.reason !== "string" ||
          body.reason.trim().length > 1000
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Escalation reason must not exceed 1000 characters."
        });
      }

      const ticket = await SupportTicket.findById(req.params.id);

      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: "Ticket not found."
        });
      }

      if (["Resolved", "Closed"].includes(ticket.status)) {
        return res.status(400).json({
          success: false,
          message: "Resolved or closed tickets cannot be escalated."
        });
      }

      if (!["High", "Urgent"].includes(ticket.priority)) {
        return res.status(400).json({
          success: false,
          message: "Only High or Urgent priority tickets can be escalated."
        });
      }

      if (ticket.escalatedToAdmin) {
        await populateTicket(ticket);

        return res.status(200).json({
          success: true,
          message: "This ticket has already been escalated to Admin.",
          ticket
        });
      }

      ticket.escalatedToAdmin = true;
      ticket.escalatedAt = new Date();
      ticket.escalatedBy = req.user._id;
      ticket.escalationReason = body.reason?.trim() || "";

      await ticket.save();
      await populateTicket(ticket);

      return res.status(200).json({
        success: true,
        message: "Ticket successfully escalated to Admin.",
        ticket
      });
    } catch (error) {
      return handleError(res, error, "Escalate support ticket");
    }
  }
);

// =====================================
// STAFF / ADMIN: UPDATE TICKET
// =====================================
router.patch(
  "/:id",
  protect,
  staffOrAdmin,
  supportPermission("edit"),
  async (req, res) => {
    try {
      if (!isValidTicketId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid ticket ID."
        });
      }

      const body = req.body || {};
      const allowedFields = ["status", "priority", "assignedTo"];
      const suppliedFields = Object.keys(body);

      if (
        !suppliedFields.length ||
        suppliedFields.some((field) => !allowedFields.includes(field))
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Only status, priority and assignedTo can be updated."
        });
      }

      const ticket = await SupportTicket.findOne(
        visibleTicketFilter(req, req.params.id)
      );

      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: "Ticket not found."
        });
      }

      if (body.status !== undefined) {
        if (!statuses.includes(body.status)) {
          return res.status(400).json({
            success: false,
            message: "Invalid ticket status."
          });
        }

        ticket.status = body.status;
      }

      if (body.priority !== undefined) {
        if (!priorities.includes(body.priority)) {
          return res.status(400).json({
            success: false,
            message: "Invalid ticket priority."
          });
        }

        ticket.priority = body.priority;
      }

      if (body.assignedTo !== undefined) {
        if (body.assignedTo === null || body.assignedTo === "") {
          ticket.assignedTo = null;
        } else {
          if (
            typeof body.assignedTo !== "string" ||
            !isValidTicketId(body.assignedTo)
          ) {
            return res.status(400).json({
              success: false,
              message: "Invalid assignee."
            });
          }

        const assignee = await User.findOne({
  _id: body.assignedTo,
  isActive: true,
  $or: [
    { role: "admin" },
    {
      role: "staff",
      assignedModules: "support"
    }
  ]
});

if (!assignee) {
  return res.status(400).json({
    success: false,
    message:
      "Assignee must be an active Admin or Staff member assigned to Support."
  });
}

if (assignee.role === "staff") {
  const permissions = assignee.permissions;

  const supportPermissions =
    permissions?.get?.("support") ||
    permissions?.support;

  if (supportPermissions?.view !== true) {
    return res.status(400).json({
      success: false,
      message: "Staff assignee must have Support view permission."
    });
  }
}

ticket.assignedTo = assignee._id;
          if (!assignee) {
            return res.status(400).json({
              success: false,
              message:
                "Assignee must be an active Admin or Staff member assigned to Support."
            });
          }

          ticket.assignedTo = assignee._id;
        }
      }

      await ticket.save();
      await populateTicket(ticket);

      return res.status(200).json({
        success: true,
        message: "Ticket updated.",
        ticket
      });
    } catch (error) {
      return handleError(res, error, "Update support ticket");
    }
  }
);

// =====================================
// STAFF / ADMIN: REPLY TO TICKET
// =====================================
router.post(
  "/:id/replies",
  protect,
  staffOrAdmin,
  supportPermission("add"),
  async (req, res) => {
    try {
      if (!isValidTicketId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid ticket ID."
        });
      }

      const message = req.body?.message;

      if (!validateMessage(message)) {
        return res.status(400).json({
          success: false,
          message:
            "Reply is required and must not exceed 3000 characters."
        });
      }

      const ticket = await SupportTicket.findOne(
        visibleTicketFilter(req, req.params.id)
      );

      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: "Ticket not found."
        });
      }

      if (["Resolved", "Closed"].includes(ticket.status)) {
        return res.status(400).json({
          success: false,
          message: "This ticket is closed for replies."
        });
      }

      ticket.messages.push({
        sender: req.user._id,
        senderRole: req.user.role,
        message: message.trim()
      });

      if (ticket.status === "Open") {
        ticket.status = "In Progress";
      }

      await ticket.save();
      await populateTicket(ticket);

      return res.status(200).json({
        success: true,
        message: "Reply added.",
        ticket
      });
    } catch (error) {
      return handleError(res, error, "Staff/Admin ticket reply");
    }
  }
);

module.exports = router;