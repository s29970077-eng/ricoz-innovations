
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// =====================================
// AUTHENTICATE USER
// =====================================
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found"
      });
    }

    if (
      user.role === "vendor" &&
      user.vendorApprovalStatus !== "approved"
    ) {
      return res.status(403).json({
        success: false,
        message: "Vendor account is awaiting Super Admin approval"
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "User account is inactive"
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token"
    });
  }
};

// =====================================
// SUPER ADMIN ONLY
// =====================================
const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: "Super Admin access only"
  });
};

// =====================================
// ROLE-BASED ACCESS
// =====================================
const allowRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to access this portal"
      });
    }

    return next();
  };
};

// =====================================
// STAFF MODULE ACCESS
// =====================================
const moduleAccess = (moduleName) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    // Super Admin has unrestricted access
    if (req.user.role === "admin") {
      return next();
    }

    if (req.user.role !== "staff") {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    const assignedModules = req.user.assignedModules || [];

    if (!assignedModules.includes(moduleName)) {
      return res.status(403).json({
        success: false,
        message: `You do not have access to ${moduleName}`
      });
    }

    return next();
  };
};

// =====================================
// STAFF ACTION-LEVEL PERMISSIONS
// =====================================
const modulePermission = (moduleName, action) => {
  const allowedActions = ["view", "add", "edit", "delete"];

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    // Validate requested action
    if (!allowedActions.includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Invalid permission action"
      });
    }

    // Super Admin bypass
    if (req.user.role === "admin") {
      return next();
    }

    if (req.user.role !== "staff") {
      return res.status(403).json({
        success: false,
        message: "Staff permission required"
      });
    }

    // Check module assignment
    const assignedModules = req.user.assignedModules || [];

    if (!assignedModules.includes(moduleName)) {
      return res.status(403).json({
        success: false,
        message: `You do not have access to ${moduleName}`
      });
    }

    // Support both Mongoose Map and plain JavaScript objects
    const permissions = req.user.permissions;
    const modulePermissions =
      permissions instanceof Map
        ? permissions.get(moduleName)
        : permissions?.[moduleName];

    const hasPermission = modulePermissions?.[action] === true;

    if (!hasPermission) {
      return res.status(403).json({
        success: false,
        message: `You do not have ${action} permission for ${moduleName}`
      });
    }

    return next();
  };
};

// =====================================
// AUTOMATIC HTTP METHOD PERMISSIONS
// =====================================
const permissionForRequest = (moduleName) => {
  return (req, res, next) => {
    const method = req.method.toUpperCase();

    const actionMap = {
      GET: "view",
      HEAD: "view",
      POST: "add",
      PUT: "edit",
      PATCH: "edit",
      DELETE: "delete"
    };

    const action = actionMap[method];

    if (!action) {
      return res.status(405).json({
        success: false,
        message: "HTTP method not supported"
      });
    }

    return modulePermission(moduleName, action)(req, res, next);
  };
};

module.exports = {
  protect,
  adminOnly,
  allowRoles,
  moduleAccess,
  modulePermission,
  permissionForRequest
};
