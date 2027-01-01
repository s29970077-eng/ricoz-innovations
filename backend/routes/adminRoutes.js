
const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Booking = require("../models/Booking");
const {
  protect,
  adminOnly
} = require("../middleware/authMiddleware");

const router = express.Router();

// =====================================
// CONFIGURATION
// =====================================

const allowedModules = [
  "farmers",
  "bookings",
  "services",
  "units",
  "processing",
  "payments",
  "reports",
  "notifications",
  "map",
  "investor",
  "support",
  "websiteCMS"
];

const allowedStaffRoles = ["Manager", "Operator", "Viewer"];

const fullAccess = { view: true, add: true, edit: true, delete: true };
const viewOnly = { view: true, add: false, edit: false, delete: false };
const noAccess = { view: false, add: false, edit: false, delete: false };

const moduleRoleDefaults = {
  Manager: {
    websiteCMS: fullAccess,
    units: viewOnly,
    payments: fullAccess,
    reports: fullAccess,
    notifications: viewOnly,
    map: viewOnly,
    investor: viewOnly
  },
  Operator: {
    websiteCMS: { view: true, add: true, edit: true, delete: false },
    farmers: fullAccess,
    bookings: fullAccess,
    units: viewOnly,
    processing: fullAccess,
    notifications: viewOnly
  },
  Viewer: {
    websiteCMS: viewOnly,
    farmers: viewOnly,
    bookings: viewOnly,
    services: viewOnly,
    units: viewOnly,
    processing: viewOnly,
    payments: viewOnly,
    reports: viewOnly,
    notifications: viewOnly,
    map: viewOnly,
    investor: viewOnly
  }
};

const getModulePermissionLimit = (module, staffRole) => {
  if (module === "support") {
    return { view: true, add: true, edit: true, delete: false };
  }

  return moduleRoleDefaults[staffRole]?.[module] || noAccess;
};

const actions = ["view", "add", "edit", "delete"];

// =====================================
// HELPERS
// =====================================

const validateEmail = email =>
  typeof email === "string" &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

const validStaffId = id =>
  mongoose.Types.ObjectId.isValid(id);

const normalizeModules = modules => {
  if (!Array.isArray(modules)) return null;

  const uniqueModules = [...new Set(modules)];

  if (!uniqueModules.every(module => allowedModules.includes(module))) {
    return null;
  }

  return uniqueModules;
};

// Role designation is the maximum permission level.
// Admin can reduce permissions but cannot exceed role limits.
const buildPermissions = (modules, staffRole, supplied = {}) => {
  const permissions = {};

  modules.forEach(module => {
    permissions[module] = {};

    const roleLimit = getModulePermissionLimit(module, staffRole);

    actions.forEach(action => {
      const requested = supplied?.[module]?.[action];
      const defaultEnabled = module === "support"
        ? false
        : roleLimit[action] === true;

      permissions[module][action] =
        roleLimit[action] === true &&
        (typeof requested === "boolean" ? requested : defaultEnabled);
    });
  });

  return permissions;
};

const getPermissionsObject = permissions => {
  if (permissions instanceof Map) {
    return Object.fromEntries(permissions);
  }

  if (permissions?.toObject) {
    return permissions.toObject();
  }

  return permissions || {};
};

const formatUser = user => {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    staffRole: user.staffRole,
    assignedModules: user.assignedModules || [],
    permissions: getPermissionsObject(user.permissions),
    isActive: user.isActive,
    vendorApprovalStatus: user.vendorApprovalStatus,
    createdAt: user.createdAt
  };
};

// All routes require authenticated Super Admin access.
router.use(protect, adminOnly);

// =====================================
// STAFF MANAGEMENT
// =====================================

// GET ALL STAFF
router.get("/staff", async (req, res) => {
  try {
    const staff = await User.find({ role: "staff" })
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      staff: staff.map(formatUser)
    });
  } catch (error) {
    console.error("Fetch staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch staff accounts"
    });
  }
});

// CREATE STAFF
router.post("/staff", async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      staffRole,
      assignedModules,
      permissions
    } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      !validateEmail(email) ||
      typeof password !== "string" ||
      password.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide a valid name, email and password of at least 8 characters"
      });
    }

    if (!allowedStaffRoles.includes(staffRole)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff designation"
      });
    }

    const modules = normalizeModules(assignedModules || []);

    if (!modules) {
      return res.status(400).json({
        success: false,
        message: "One or more assigned modules are invalid"
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existing = await User.findOne({
      email: normalizedEmail
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists"
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: "staff",
      staffRole,
      assignedModules: modules,
      permissions: buildPermissions(modules, staffRole, permissions),
      createdBy: req.user._id,
      isActive: true
    });

    return res.status(201).json({
      success: true,
      message: "Staff account created successfully",
      staff: formatUser(user)
    });
  } catch (error) {
    console.error("Create staff error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create staff account"
    });
  }
});

// UPDATE STAFF PROFILE
router.patch("/staff/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validStaffId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID"
      });
    }

    const staff = await User.findOne({
      _id: id,
      role: "staff"
    });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff account not found"
      });
    }

    const { name, email, staffRole } = req.body;

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Staff name cannot be empty"
        });
      }

      staff.name = name.trim();
    }

    if (email !== undefined) {
      if (!validateEmail(email)) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid email address"
        });
      }

      const normalizedEmail = email.toLowerCase().trim();

      const existing = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: staff._id }
      });

      if (existing) {
        return res.status(409).json({
          success: false,
          message: "Email is already in use"
        });
      }

      staff.email = normalizedEmail;
    }

    if (staffRole !== undefined) {
      if (!allowedStaffRoles.includes(staffRole)) {
        return res.status(400).json({
          success: false,
          message: "Invalid staff designation"
        });
      }

      const existingPermissions = getPermissionsObject(staff.permissions);

      staff.staffRole = staffRole;

      staff.permissions = buildPermissions(
        staff.assignedModules || [],
        staffRole,
        existingPermissions
      );
    }

    await staff.save();

    return res.json({
      success: true,
      message: "Staff profile updated",
      staff: formatUser(staff)
    });
  } catch (error) {
    console.error("Update staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update staff profile"
    });
  }
});

// UPDATE ASSIGNED MODULES
router.patch("/staff/:id/modules", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validStaffId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID"
      });
    }

    const modules = normalizeModules(req.body.assignedModules);

    if (!modules) {
      return res.status(400).json({
        success: false,
        message: "Invalid assigned modules"
      });
    }

    const staff = await User.findOne({
      _id: id,
      role: "staff"
    });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff account not found"
      });
    }

    const existingPermissions = getPermissionsObject(staff.permissions);

    staff.assignedModules = modules;

    staff.permissions = buildPermissions(
      modules,
      staff.staffRole || "Viewer",
      existingPermissions
    );

    await staff.save();

    return res.json({
      success: true,
      message: "Staff modules updated",
      staff: formatUser(staff)
    });
  } catch (error) {
    console.error("Update modules error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update staff modules"
    });
  }
});

// UPDATE INDIVIDUAL PERMISSIONS
router.patch("/staff/:id/permissions", async (req, res) => {
  try {
    const { id } = req.params;
    const { permissions } = req.body;

    if (!validStaffId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID"
      });
    }

    if (
      !permissions ||
      typeof permissions !== "object" ||
      Array.isArray(permissions)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid permissions object is required"
      });
    }

    const staff = await User.findOne({
      _id: id,
      role: "staff"
    });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff account not found"
      });
    }

    for (const module of Object.keys(permissions)) {
      if (!staff.assignedModules.includes(module)) {
        return res.status(400).json({
          success: false,
          message: `Module '${module}' is not assigned to this staff member`
        });
      }

      if (
        !permissions[module] ||
        typeof permissions[module] !== "object" ||
        Array.isArray(permissions[module])
      ) {
        return res.status(400).json({
          success: false,
          message: `Invalid permissions for ${module}`
        });
      }

      for (const action of Object.keys(permissions[module])) {
        if (
          !actions.includes(action) ||
          typeof permissions[module][action] !== "boolean"
        ) {
          return res.status(400).json({
            success: false,
            message: `Invalid permission '${action}' for ${module}`
          });
        }
      }
    }

    const existingPermissions = getPermissionsObject(staff.permissions);

    const mergedPermissions = {
      ...existingPermissions
    };

    staff.assignedModules.forEach(module => {
      mergedPermissions[module] = {
        ...existingPermissions[module],
        ...permissions[module]
      };
    });

    staff.permissions = buildPermissions(
      staff.assignedModules || [],
      staff.staffRole || "Viewer",
      mergedPermissions
    );

    await staff.save();

    return res.json({
      success: true,
      message: "Staff permissions updated",
      staff: formatUser(staff)
    });
  } catch (error) {
    console.error("Update permissions error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update staff permissions"
    });
  }
});

// ACTIVATE / DEACTIVATE STAFF
router.patch("/staff/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (!validStaffId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID"
      });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false"
      });
    }

    const staff = await User.findOneAndUpdate(
      { _id: id, role: "staff" },
      { $set: { isActive } },
      { new: true, runValidators: true }
    );

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff account not found"
      });
    }

    return res.json({
      success: true,
      message: `Staff account ${isActive ? "activated" : "deactivated"}`,
      staff: formatUser(staff)
    });
  } catch (error) {
    console.error("Staff status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update staff status"
    });
  }
});

// DELETE STAFF
router.delete("/staff/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validStaffId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID"
      });
    }

    const staff = await User.findOneAndDelete({
      _id: id,
      role: "staff"
    });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff account not found"
      });
    }

    return res.json({
      success: true,
      message: "Staff account deleted successfully"
    });
  } catch (error) {
    console.error("Delete staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete staff account"
    });
  }
});

// =====================================
// VENDOR MANAGEMENT
// =====================================

// GET ALL VENDORS
router.get("/vendors", async (req, res) => {
  try {
    const vendors = await User.find({ role: "vendor" })
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      vendors: vendors.map(formatUser)
    });
  } catch (error) {
    console.error("Fetch vendors error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch vendors"
    });
  }
});

// GET PENDING VENDORS
router.get("/vendors/pending", async (req, res) => {
  try {
    const vendors = await User.find({
      role: "vendor",
      vendorApprovalStatus: "pending"
    }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      vendors: vendors.map(formatUser)
    });
  } catch (error) {
    console.error("Pending vendors error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch pending vendors"
    });
  }
});

// APPROVE VENDOR
router.patch("/vendors/:id/approve", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validStaffId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vendor ID"
      });
    }

    const vendor = await User.findOne({
      _id: id,
      role: "vendor"
    });

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: "Vendor not found"
      });
    }

    vendor.vendorApprovalStatus = "approved";
    vendor.isActive = true;

    await vendor.save();

    return res.json({
      success: true,
      message: "Vendor approved successfully",
      vendor: formatUser(vendor)
    });
  } catch (error) {
    console.error("Approve vendor error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to approve vendor"
    });
  }
});

// REJECT VENDOR
router.patch("/vendors/:id/reject", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validStaffId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vendor ID"
      });
    }

    const vendor = await User.findOneAndUpdate(
      { _id: id, role: "vendor" },
      {
        $set: {
          vendorApprovalStatus: "rejected",
          isActive: false
        }
      },
      { new: true, runValidators: true }
    );

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: "Vendor not found"
      });
    }

    return res.json({
      success: true,
      message: "Vendor application rejected",
      vendor: formatUser(vendor)
    });
  } catch (error) {
    console.error("Reject vendor error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reject vendor"
    });
  }
});

// ACTIVATE / DEACTIVATE APPROVED VENDOR
router.patch("/vendors/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (!validStaffId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vendor ID"
      });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false"
      });
    }

    const vendor = await User.findOneAndUpdate(
      {
        _id: id,
        role: "vendor",
        vendorApprovalStatus: "approved"
      },
      { $set: { isActive } },
      { new: true, runValidators: true }
    );

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: "Approved vendor not found"
      });
    }

    return res.json({
      success: true,
      message: `Vendor ${isActive ? "activated" : "deactivated"}`,
      vendor: formatUser(vendor)
    });
  } catch (error) {
    console.error("Vendor status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update vendor status"
    });
  }
});

// =====================================
// VENDOR BOOKING ASSIGNMENT
// =====================================

// GET APPROVED AND ACTIVE VENDORS
router.get("/vendors/available", async (req, res) => {
  try {
    const vendors = await User.find({
      role: "vendor",
      vendorApprovalStatus: "approved",
      isActive: true
    })
      .select("name email")
      .sort({ name: 1 });

    return res.json({
      success: true,
      count: vendors.length,
      vendors
    });
  } catch (error) {
    console.error("Available vendors error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch available vendors"
    });
  }
});


// ASSIGN OR REASSIGN A BOOKING TO A VENDOR
router.patch("/bookings/:id/assign", async (req, res) => {
  try {
    const { id } = req.params;
    const { vendorId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(vendorId)) {
      return res.status(400).json({
        success: false,
        message: "Valid vendor ID is required"
      });
    }

    const vendor = await User.findOne({
      _id: vendorId,
      role: "vendor",
      vendorApprovalStatus: "approved",
      isActive: true
    });

    if (!vendor) {
      return res.status(404).json({
        success: false,
        message: "Approved and active vendor not found"
      });
    }

    // Only Pending and Confirmed bookings can be assigned.
    const allowedStatuses = ["Pending", "Confirmed"];

    const booking = await Booking.findOneAndUpdate(
      {
        _id: id,
        status: { $in: allowedStatuses }
      },
      {
        $set: { vendorId: vendor._id }
      },
      {
        new: true,
        runValidators: true
      }
    );

    if (!booking) {
      const existingBooking = await Booking.findById(id);

      if (!existingBooking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found"
        });
      }

      return res.status(409).json({
        success: false,
        message: `Vendor reassignment is not allowed when booking status is ${existingBooking.status}`
      });
    }

    return res.json({
      success: true,
      message: "Booking assigned to vendor successfully",
      booking,
      vendor: {
        id: vendor._id,
        name: vendor.name,
        email: vendor.email
      }
    });
  } catch (error) {
    console.error("Vendor assignment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to assign booking"
    });
  }
});


module.exports = router;
