
const express = require("express");

const Service = require("../models/Service");
const Booking = require("../models/Booking");
const ProcessingJob = require("../models/ProcessingJob");

const {
  createCustomerNotification
} = require("../notificationService");

const {
  protect,
  moduleAccess,
  allowRoles,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

    if (oldName !== newName) {
      changedFields.push("name");
    }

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
// CUSTOMER - VIEW ACTIVE SERVICES ONLY
// =====================================

router.get(
  "/active",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const services = await Service.find({
        status: "Active"
      })
        .select("id name description rate unit status")
        .sort({ name: 1 });

      return res.status(200).json({
        success: true,
        count: services.length,
        services
      });
    } catch (error) {
      console.error("Customer active services error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch available services"
      });
    }
  }
);

// =====================================
// STAFF / ADMIN SERVICE MANAGEMENT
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
    const { name, description, rate, unit, status } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      rate === undefined ||
      rate === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "Service name and rate are required"
      });
    }

    const serviceName = name.trim();
    const numericRate = Number(rate);

    if (!Number.isFinite(numericRate) || numericRate < 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid non-negative service rate"
      });
    }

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
      rate: numericRate,
      unit: unit || "kg",
      status: status || "Active"
    });

    return res.status(201).json({
      success: true,
      message: "Service created successfully",
      service
    });
  } catch (error) {
    console.error("Create service error:", error);

    return res.status(400).json({
      success: false,
      message: "Unable to create service",
      error: error.message
    });
  }
});

// =====================================
// UPDATE SERVICE
// =====================================

router.put("/:id", permissionForRequest("services"), async (req, res) => {
  try {
    const allowedFields = [
      "name",
      "description",
      "rate",
      "unit",
      "status"
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    const existingService = await Service.findOne({
      id: req.params.id
    });

    if (!existingService) {
      return res.status(404).json({
        success: false,
        message: "Service not found"
      });
    }

    if (updates.name !== undefined) {
      if (typeof updates.name !== "string" || !updates.name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Service name cannot be empty"
        });
      }

      updates.name = updates.name.trim();

      const duplicate = await Service.findOne({
        id: { $ne: req.params.id },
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

    if (updates.description !== undefined) {
      if (typeof updates.description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid service description"
        });
      }

      updates.description = updates.description.trim();
    }

    if (updates.rate !== undefined) {
      updates.rate = Number(updates.rate);

      if (!Number.isFinite(updates.rate) || updates.rate < 0) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid non-negative service rate"
        });
      }
    }

    const service = await Service.findOneAndUpdate(
      { id: req.params.id },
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

    return res.status(200).json({
      success: true,
      message: "Service updated successfully",
      service
    });
  } catch (error) {
    console.error("Update service error:", error);

    return res.status(400).json({
      success: false,
      message: "Unable to update service",
      error: error.message
    });
  }
});

// =====================================
// DELETE SERVICE
// =====================================

router.delete("/:id", permissionForRequest("services"), async (req, res) => {
  try {
    const service = await Service.findOne({
      id: req.params.id
    });

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Service not found"
      });
    }

    // Protect HarvestIQ's core Cold-Press Oil Extraction service
    const coreServiceName = service.name?.toLowerCase() || "";

    if (
      coreServiceName.includes("cold press") ||
      coreServiceName.includes("cold-press") ||
      coreServiceName.includes("oil extraction")
    ) {
      return res.status(403).json({
        success: false,
        message: "The core Cold-Press Oil Extraction service cannot be deleted."
      });
    }

    // Protect services already used in bookings
    const linkedBooking = await Booking.findOne({
      service: {
        $regex: `^${escapeRegex(service.name)}$`,
        $options: "i"
      }
    });

    // Protect services already used in processing jobs
    const linkedJob = await ProcessingJob.findOne({
      serviceType: service.name
    });

    if (linkedBooking || linkedJob) {
      return res.status(409).json({
        success: false,
        message: "This service is linked to existing bookings or processing jobs. Mark it Inactive instead of deleting it."
      });
    }

    await Service.findOneAndDelete({
      id: req.params.id
    });

    return res.status(200).json({
      success: true,
      message: "Service deleted successfully"
    });
  } catch (error) {
    console.error("Delete service error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete service",
      error: error.message
    });
  }
});

module.exports = router;
