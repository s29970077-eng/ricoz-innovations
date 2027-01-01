
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// =====================================
// STAFF ACTION PERMISSIONS
// =====================================
const permissionSchema = new mongoose.Schema(
  {
    view: { type: Boolean, default: false },
    add: { type: Boolean, default: false },
    edit: { type: Boolean, default: false },
    delete: { type: Boolean, default: false }
  },
  { _id: false }
);

// =====================================
// USER SCHEMA
// =====================================
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false
    },

    // Main account type - preserve existing roles
    role: {
      type: String,
      enum: ["admin", "staff", "customer", "vendor"],
      default: "customer"
    },

    // Vendor approval by Super Admin
    vendorApprovalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: null
    },

    // Staff designation
    staffRole: {
      type: String,
      enum: ["Manager", "Operator", "Viewer"],
      default: undefined
    },

    // Existing module assignments
    assignedModules: {
      type: [String],
      default: []
    },

    // Individual permissions for each module
    permissions: {
      type: Map,
      of: permissionSchema,
      default: () => ({})
    },

    // Administrator who created this staff account
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    pendingEmail: {
  type: String,
  default: null,
  lowercase: true,
  trim: true,
  select: false,
},

emailChangeOtpHash: {
  type: String,
  default: null,
  select: false,
},

emailChangeOtpExpires: {
  type: Date,
  default: null,
  select: false,
},

emailChangeOtpAttempts: {
  type: Number,
  default: 0,
  select: false,
},

passwordResetTokenHash: {
  type: String,
  default: null,
  select: false,
},

passwordResetExpires: {
  type: Date,
  default: null,
  select: false,
},

    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

// =====================================
// VALIDATE ROLE-SPECIFIC INFORMATION
// =====================================
userSchema.pre("validate", function () {
  if (this.role === "vendor") {
    if (!this.vendorApprovalStatus) {
      this.vendorApprovalStatus = "pending";
      this.isActive = false;
    }
  } else {
    this.vendorApprovalStatus = null;
  }

  if (this.role === "staff") {
    // Legacy staff accounts receive the safest designation.
    if (!this.staffRole) {
      this.staffRole = "Viewer";
    }
  } else {
    this.staffRole = undefined;
    this.permissions = undefined;
    this.createdBy = undefined;
  }
});

// =====================================
// HASH PASSWORD BEFORE SAVING
// =====================================
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 12);
});

// =====================================
// COMPARE LOGIN PASSWORD
// =====================================
userSchema.methods.comparePassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// =====================================
// HIDE PASSWORD FROM JSON RESPONSES
// =====================================
userSchema.set("toJSON", {
  flattenMaps: true,
  transform: function (doc, ret) {
    delete ret.password;
    return ret;
  }
});

module.exports = mongoose.model("User", userSchema);
