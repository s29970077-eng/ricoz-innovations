
const express = require("express");

const Service = require("../models/Service");
const Booking = require("../models/Booking");
const ProcessingJob = require("../models/ProcessingJob");

const {
  createCustomerNotification
} = require("../notificationService");

const {
  protect,
  adminOnly,
  moduleAccess,
  allowRoles,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

const ALLOWED_STATUSES = ["Active", "Upcoming", "Inactive"];
const ALLOWED_UNITS = ["kg", "quintal", "batch"];

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const validateRate = (value) => {
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    typeof value === "boolean" ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  ) {
    return false;
  }

  return true;
};

const isCoreService = (name) =>
  typeof name === "string" &&
  /cold[\s-]*press|oil\s+extraction/i.test(name);

// =====================================
// NOTIFY CUSTOMERS AFFECTED BY A SERVICE CHANGE
// =====================================

async function notifyAffectedCustomers(previousService, updatedService) {
  try {
    if (!previousService || !updatedService) {
      return;
    }

    const oldName = previousService.name;
    const newName = updatedService.name;

    const changedFields = [];

    if (oldName !== newName) changedFields.push("name");

    if (previousService.description !== updatedService.description) {
      changedFields.push("description");
    }

    if (Number(previousService.rate) !== Number(updatedService.rate)) {
      changedFields.push("rate");
    }

    if (previousService.unit !== updatedService.unit) {
      changedFields.push("unit");
    }

    if (previousService.status !== updatedService.status) {
      changedFields.push("status");
    }

    if (changedFields.length === 0) {
      return;
    }

    const linkedCustomers = await Booking.distinct("customerId", {
      service: {
        $regex: `^${escapeRegex(oldName)}$`,
        $options: "i"
      },
      customerId: { $ne: null }
    });

    if (!linkedCustomers.length) {
      return;
    }

    let title = "Service information updated";
    let message = `The ${oldName} service has been updated. Please review the latest service information.`;

    if (
      previousService.status === "Active" &&
      updatedService.status === "Inactive"
    ) {
      title = "Service temporarily unavailable";
      message = `The ${oldName} service is now marked as inactive. Please contact the team if you need assistance with an existing booking.`;
    } else if (
      previousService.status === "Inactive" &&
      updatedService.status === "Active"
    ) {
      title = "Service available again";
      message = `The ${newName} service is active again and available for new bookings.`;
    } else if (oldName !== newName) {
      title = "Service name updated";
      message = `The service previously called ${oldName} is now listed as ${newName}. Your existing booking records remain associated with the original service name.`;
    } else if (
      Number(previousService.rate) !== Number(updatedService.rate) ||
      previousService.unit !== updatedService.unit
    ) {
      title = "Service rate or unit updated";
      message = `The ${newName} service rate or unit has changed. Please review the latest service information before making another booking.`;
    }

    await Promise.allSettled(
      linkedCustomers.map((customerId) =>
        createCustomerNotification({
          customerId,
          type: "service",
          title,
          message
        })
      )
    );
  } catch (error) {
    console.error("Service customer notification error:", error);
  }
}

// =====================================
// CUSTOMER - ACTIVE AND UPCOMING SERVICES
// =====================================

router.get(
  "/active",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const records = await Service.find({
        status: { $in: ["Active", "Upcoming"] }
      })
        .select(
          "id name description rate unit status pricingApprovalStatus approvedRate approvedUnit"
        )
        .sort({ name: 1 });

      const services = records.map((service) => {
        const item = service.toObject
          ? service.toObject()
          : { ...service };

        // Keep the last approved rate visible even if a newer
        // proposal is pending or rejected.
        const hasApprovedRate =
          item.approvedRate !== null &&
          item.approvedRate !== undefined;

        return {
          ...item,
          rate: hasApprovedRate ? item.approvedRate : null,
          unit: hasApprovedRate
            ? (item.approvedUnit || item.unit)
            : item.unit,
          pricingApprovalStatus:
            item.pricingApprovalStatus || "unverified"
        };
      });

      return res.status(200).json({
        success: true,
        count: services.length,
        services
      });
    } catch (error) {
      console.error("Customer services error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch available services"
      });
    }
  }
);

// =====================================
// ADMIN / STAFF SERVICE MANAGEMENT
// =====================================

router.use(protect);
router.use(moduleAccess("services"));

// =====================================
// GET ALL SERVICES
// =====================================

router.get("/", permissionForRequest("services"), async (req, res) => {
  try {
    const services = await Service.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: services.length,
      services
    });
  } catch (error) {
    console.error("Fetch services error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch services"
    });
  }
});

// =====================================
// CREATE SERVICE
// =====================================

router.post("/", permissionForRequest("services"), async (req, res) => {
  try {
    const {
      name,
      description,
      rate,
      unit,
      status
    } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid service name is required"
      });
    }

    if (!validateRate(rate)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid non-negative service rate"
      });
    }

    if (
      description !== undefined &&
      typeof description !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be text"
      });
    }

    const finalUnit = unit === undefined ? "kg" : unit;
    const finalStatus = status === undefined ? "Active" : status;

    if (!ALLOWED_UNITS.includes(finalUnit)) {
      return res.status(400).json({
        success: false,
        message: "Unit must be kg, quintal or batch"
      });
    }

    if (!ALLOWED_STATUSES.includes(finalStatus)) {
      return res.status(400).json({
        success: false,
        message: "Status must be Active, Upcoming or Inactive"
      });
    }

    const serviceName = name.trim();

    const duplicate = await Service.findOne({
      name: {
        $regex: `^${escapeRegex(serviceName)}$`,
        $options: "i"
      }
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "A service with this name already exists"
      });
    }

    const service = await Service.create({
      id: `SRV${Date.now()}`,
      name: serviceName,
      description: description?.trim() || "",
      rate: Number(rate),
      unit: finalUnit,
      status: finalStatus
    });

    return res.status(201).json({
      success: true,
      message: "Service created successfully",
      service
    });
  } catch (error) {
    console.error("Create service error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A service with this name or ID already exists"
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid service details"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create service"
    });
  }
});

// =====================================
// PRICING PROPOSAL
// =====================================

router.post(
  "/:id/pricing/proposal",
  permissionForRequest("services"),
  async (req, res) => {
    try {
      const { rate, unit } = req.body;
      const serviceId = req.params.id;

      if (!/^SRV[A-Za-z0-9_-]+$/.test(serviceId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid service ID"
        });
      }

      if (!validateRate(rate) || !ALLOWED_UNITS.includes(unit)) {
        return res.status(400).json({
          success: false,
          message: "Provide a valid rate and unit"
        });
      }

      const service = await Service.findOne({ id: serviceId });

      if (!service) {
        return res.status(404).json({
          success: false,
          message: "Service not found"
        });
      }

      if (service.rateLocked) {
        return res.status(409).json({
          success: false,
          message: "Pricing is locked. Super Admin must unlock it first."
        });
      }

      service.proposedRate = Number(rate);
      service.proposedUnit = unit;
      service.proposalSubmittedBy = req.user._id;
      service.proposalSubmittedAt = new Date();
      service.pricingApprovalStatus = "pending";
      service.pricingRejectionReason = "";

      await service.save();

      return res.status(200).json({
        success: true,
        message: "Pricing proposal submitted for Super Admin approval",
        service
      });
    } catch (error) {
      console.error("Pricing proposal error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to submit pricing proposal"
      });
    }
  }
);

// =====================================
// APPROVE PRICING — SUPER ADMIN ONLY
// =====================================

router.post(
  "/:id/pricing/approve",
  adminOnly,
  async (req, res) => {
    try {
      const service = await Service.findOne({ id: req.params.id });

      if (!service) {
        return res.status(404).json({
          success: false,
          message: "Service not found"
        });
      }

      if (
        service.pricingApprovalStatus !== "pending" ||
        service.proposedRate === null ||
        !service.proposedUnit
      ) {
        return res.status(409).json({
          success: false,
          message: "No pending pricing proposal to approve"
        });
      }

      const previousService = {
        name: service.name,
        description: service.description,
        rate: service.rate,
        unit: service.unit,
        status: service.status
      };

      service.rate = service.proposedRate;
      service.unit = service.proposedUnit;
      service.approvedRate = service.proposedRate;
      service.approvedUnit = service.proposedUnit;
      service.approvedBy = req.user._id;
      service.approvedAt = new Date();
      service.rateLocked = true;
      service.pricingApprovalStatus = "approved";

      service.proposedRate = null;
      service.proposedUnit = null;
      service.proposalSubmittedBy = null;
      service.proposalSubmittedAt = null;
      service.pricingRejectionReason = "";

      await service.save();

      await notifyAffectedCustomers(previousService, service);

      return res.status(200).json({
        success: true,
        message: "Pricing approved and locked successfully",
        service
      });
    } catch (error) {
      console.error("Pricing approval error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to approve pricing"
      });
    }
  }
);

// =====================================
// REJECT PRICING — SUPER ADMIN ONLY
// =====================================

router.post(
  "/:id/pricing/reject",
  adminOnly,
  async (req, res) => {
    try {
      const service = await Service.findOne({ id: req.params.id });

      if (!service) {
        return res.status(404).json({
          success: false,
          message: "Service not found"
        });
      }

      if (service.pricingApprovalStatus !== "pending") {
        return res.status(409).json({
          success: false,
          message: "No pending pricing proposal to reject"
        });
      }

      const reason = req.body.reason;

      if (reason !== undefined && typeof reason !== "string") {
        return res.status(400).json({
          success: false,
          message: "Rejection reason must be text"
        });
      }

      service.pricingApprovalStatus = "rejected";
      service.pricingRejectionReason = reason?.trim() || "";

      service.proposedRate = null;
      service.proposedUnit = null;
      service.proposalSubmittedBy = null;
      service.proposalSubmittedAt = null;

      await service.save();

      return res.status(200).json({
        success: true,
        message: "Pricing proposal rejected",
        service
      });
    } catch (error) {
      console.error("Pricing rejection error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to reject pricing proposal"
      });
    }
  }
);

// =====================================
// UNLOCK PRICING — SUPER ADMIN ONLY
// =====================================

router.post(
  "/:id/pricing/unlock",
  adminOnly,
  async (req, res) => {
    try {
      const service = await Service.findOne({ id: req.params.id });

      if (!service) {
        return res.status(404).json({
          success: false,
          message: "Service not found"
        });
      }

      if (!service.rateLocked) {
        return res.status(409).json({
          success: false,
          message: "Pricing is already unlocked"
        });
      }

      service.rateLocked = false;

      await service.save();

      return res.status(200).json({
        success: true,
        message: "Pricing unlocked. A new proposal can now be submitted.",
        service
      });
    } catch (error) {
      console.error("Pricing unlock error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to unlock pricing"
      });
    }
  }
);

// =====================================
// UPDATE SERVICE
// =====================================

router.put("/:id", permissionForRequest("services"), async (req, res) => {
  try {
    const serviceId = req.params.id;

    if (
      typeof serviceId !== "string" ||
      !/^SRV[A-Za-z0-9_-]+$/.test(serviceId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID"
      });
    }

    const pricingFieldsSubmitted =
      req.body.rate !== undefined ||
      req.body.unit !== undefined;

    if (pricingFieldsSubmitted) {
      return res.status(403).json({
        success: false,
        message:
          "Direct rate or unit updates are disabled. Submit a pricing proposal for Super Admin approval."
      });
    }

    const allowedFields = [
      "name",
      "description",
      "status"
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    if (updates.name !== undefined) {
      if (
        typeof updates.name !== "string" ||
        !updates.name.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Service name cannot be empty"
        });
      }

      updates.name = updates.name.trim();
    }

    if (updates.description !== undefined) {
      if (typeof updates.description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Description must be text"
        });
      }

      updates.description = updates.description.trim();
    }

    if (
      updates.status !== undefined &&
      !ALLOWED_STATUSES.includes(updates.status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Status must be Active, Upcoming or Inactive"
      });
    }

    const existingService = await Service.findOne({
      id: serviceId
    });

    if (!existingService) {
      return res.status(404).json({
        success: false,
        message: "Service not found"
      });
    }

    if (updates.name !== undefined) {
      const duplicate = await Service.findOne({
        id: { $ne: serviceId },
        name: {
          $regex: `^${escapeRegex(updates.name)}$`,
          $options: "i"
        }
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "A service with this name already exists"
        });
      }
    }

    const service = await Service.findOneAndUpdate(
      { id: serviceId },
      { $set: updates },
      {
        new: true,
        runValidators: true
      }
    );

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found"
      });
    }

    await notifyAffectedCustomers(existingService, service);

    return res.json({
      success: true,
      message: "Service updated successfully",
      service
    });
  } catch (error) {
    console.error("Update service error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update service"
    });
  }
});

// =====================================
// DELETE SERVICE
// =====================================

router.delete("/:id", permissionForRequest("services"), async (req, res) => {
  try {
    const serviceId = req.params.id;

    if (
      typeof serviceId !== "string" ||
      !/^SRV[A-Za-z0-9_-]+$/.test(serviceId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid service ID"
      });
    }

    const service = await Service.findOne({ id: serviceId });

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found"
      });
    }

    if (isCoreService(service.name)) {
      return res.status(403).json({
        success: false,
        message:
          "The core Cold-Press Oil Extraction service cannot be deleted."
      });
    }

    const [linkedBooking, linkedJob] = await Promise.all([
      Booking.findOne({
        service: {
          $regex: `^${escapeRegex(service.name)}$`,
          $options: "i"
        }
      }),
      ProcessingJob.findOne({
        serviceType: service.name
      })
    ]);

    if (linkedBooking || linkedJob) {
      return res.status(409).json({
        success: false,
        message:
          "This service is linked to existing bookings or processing jobs. Mark it Inactive instead of deleting it."
      });
    }

    await service.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Service deleted successfully"
    });
  } catch (error) {
    console.error("Delete service error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete service"
    });
  }
});

module.exports = router;
