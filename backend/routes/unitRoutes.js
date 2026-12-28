
const express = require("express");
const mongoose = require("mongoose");

const Unit = require("../models/Unit");
const User = require("../models/User");
const Booking = require("../models/Booking");
const ProcessingJob = require("../models/ProcessingJob");

const {
  protect,
  moduleAccess,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

const ALLOWED_STATUSES = [
  "Available",
  "Assigned",
  "On Route",
  "Processing",
  "Maintenance",
  "Inactive"
];

const ALLOWED_SERVICES = [
  "Cleaning",
  "Grading",
  "Dehydration",
  "Cold Press Oil Extraction"
];

const ALLOWED_CAPACITY_UNITS = [
  "kg",
  "quintal",
  "batch"
];

const ACTIVE_PROCESSING_STATUSES = [
  "Pending",
  "In Progress"
];

router.use(protect);
router.use(moduleAccess("units"));

function validId(id) {
  return mongoose.isValidObjectId(id);
}

function validateText(value, field, required = false, maxLength = 200) {
  if (value === undefined || value === null) {
    return required ? `${field} is required.` : null;
  }

  if (typeof value !== "string") {
    return `${field} must be text.`;
  }

  const trimmed = value.trim();

  if (required && !trimmed) {
    return `${field} is required.`;
  }

  if (trimmed.length > maxLength) {
    return `${field} cannot exceed ${maxLength} characters.`;
  }

  return null;
}

function validateNumber(value, field, minimum = 0, maximum = Infinity) {
  if (
    value === null ||
    value === "" ||
    typeof value === "boolean" ||
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return `${field} must be a valid number.`;
  }

  if (value < minimum || value > maximum) {
    return `${field} must be between ${minimum} and ${maximum}.`;
  }

  return null;
}

function validateServices(services) {
  if (!Array.isArray(services)) {
    return "Services must be provided as an array.";
  }

  if (
    services.some(
      service =>
        typeof service !== "string" ||
        !ALLOWED_SERVICES.includes(service)
    )
  ) {
    return "One or more services are invalid.";
  }

  return null;
}

function validateLocationText(value, field) {
  return validateText(value, field, false, 150);
}

function handleError(res, error, operation) {
  console.error(`${operation}:`, error);

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Unit ID or vehicle number already exists."
    });
  }

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide valid mobile unit details."
    });
  }

  return res.status(500).json({
    success: false,
    message: "Unable to complete the mobile unit request."
  });
}

function validateUnitId(req, res) {
  if (!validId(req.params.id)) {
    res.status(400).json({
      success: false,
      message: "Invalid unit ID."
    });

    return false;
  }

  return true;
}

// =====================================
// ACTIVE PROCESSING JOB SAFEGUARDS
// =====================================

async function getActiveProcessingJobs(unitId) {
  return ProcessingJob.find({
    unit: unitId,
    status: { $in: ACTIVE_PROCESSING_STATUSES }
  }).select("status");
}

function getActiveJobStatusError(jobs, nextStatus, currentStatus) {
  if (nextStatus === currentStatus || jobs.length === 0) {
    return null;
  }

  const allPending = jobs.every(
    job => job.status === "Pending"
  );

  const allInProgress = jobs.every(
    job => job.status === "In Progress"
  );

  const permittedStatuses = allPending
    ? ["Assigned", "On Route"]
    : allInProgress
      ? ["Processing"]
      : [];

  if (!permittedStatuses.includes(nextStatus)) {
    return (
      "Cannot change this unit's status while active processing " +
      "work is assigned to it."
    );
  }

  return null;
}

// =====================================
// GET ALL MOBILE UNITS
// GET /api/units
// =====================================

router.get("/", permissionForRequest("units"), async (req, res) => {
  try {
    const units = await Unit.find()
      .populate("assignedVendor", "name email")
      .populate("assignedBooking", "bookingId farmer service status")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: units.length,
      units
    });
  } catch (error) {
    return handleError(res, error, "Fetch units");
  }
});

// =====================================
// CREATE MOBILE UNIT
// POST /api/units
// =====================================

router.post("/", permissionForRequest("units"), async (req, res) => {
  try {
    const body = req.body || {};

    const {
      unitId,
      name,
      vehicleNumber,
      unitType,
      capacity,
      capacityUnit,
      services,
      status,
      currentLocation,
      operatorName,
      contactNumber,
      lastServiceDate,
      notes
    } = body;

    const nameError = validateText(name, "Unit name", true, 150);
    const vehicleError = validateText(
      vehicleNumber,
      "Vehicle number",
      true,
      30
    );

    if (nameError || vehicleError) {
      return res.status(400).json({
        success: false,
        message: nameError || vehicleError
      });
    }

    if (
      unitId !== undefined &&
      (
        typeof unitId !== "string" ||
        !unitId.trim() ||
        unitId.trim().length > 60
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid unit ID value."
      });
    }

    if (unitType !== undefined) {
      const error = validateText(unitType, "Unit type", false, 100);

      if (error) {
        return res.status(400).json({
          success: false,
          message: error
        });
      }
    }

    if (capacity !== undefined) {
      const error = validateNumber(capacity, "Capacity");

      if (error) {
        return res.status(400).json({
          success: false,
          message: error
        });
      }
    }

    if (
      capacityUnit !== undefined &&
      !ALLOWED_CAPACITY_UNITS.includes(capacityUnit)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid capacity unit."
      });
    }

    if (services !== undefined) {
      const error = validateServices(services);

      if (error) {
        return res.status(400).json({
          success: false,
          message: error
        });
      }
    }

    if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mobile unit status."
      });
    }

    if (
      currentLocation !== undefined &&
      (
        !currentLocation ||
        typeof currentLocation !== "object" ||
        Array.isArray(currentLocation)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid current location."
      });
    }

    if (currentLocation) {
      const locationFields = [
        ["village", "Village"],
        ["district", "District"],
        ["state", "State"]
      ];

      for (const [field, label] of locationFields) {
        if (currentLocation[field] !== undefined) {
          const error = validateLocationText(
            currentLocation[field],
            label
          );

          if (error) {
            return res.status(400).json({
              success: false,
              message: error
            });
          }
        }
      }

      if (
        currentLocation.latitude !== undefined &&
        currentLocation.latitude !== null
      ) {
        const error = validateNumber(
          currentLocation.latitude,
          "Latitude",
          -90,
          90
        );

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }
      }

      if (
        currentLocation.longitude !== undefined &&
        currentLocation.longitude !== null
      ) {
        const error = validateNumber(
          currentLocation.longitude,
          "Longitude",
          -180,
          180
        );

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }
      }
    }

    for (const [value, field, maxLength] of [
      [operatorName, "Operator name", 150],
      [contactNumber, "Contact number", 30],
      [notes, "Notes", 2000]
    ]) {
      if (value !== undefined) {
        const error = validateText(value, field, false, maxLength);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }
      }
    }

    let parsedServiceDate = null;

    if (
      lastServiceDate !== undefined &&
      lastServiceDate !== null &&
      lastServiceDate !== ""
    ) {
      parsedServiceDate = new Date(lastServiceDate);

      if (Number.isNaN(parsedServiceDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid last service date."
        });
      }
    }

    const unit = await Unit.create({
      unitId: unitId?.trim() || `UNIT-${Date.now()}`,
      name: name.trim(),
      vehicleNumber: vehicleNumber.trim().toUpperCase(),
      unitType: unitType?.trim() || "Mobile Processing Unit",
      capacity: capacity ?? 0,
      capacityUnit: capacityUnit || "kg",
      services: services || [],
      status: status || "Available",
      currentLocation: currentLocation || {},
      operatorName: operatorName?.trim() || "",
      contactNumber: contactNumber?.trim() || "",
      lastServiceDate: parsedServiceDate,
      notes: notes?.trim() || ""
    });

    return res.status(201).json({
      success: true,
      message: "Mobile unit created successfully.",
      unit
    });
  } catch (error) {
    return handleError(res, error, "Create unit");
  }
});

// =====================================
// GET SINGLE MOBILE UNIT
// GET /api/units/:id
// =====================================

router.get("/:id", permissionForRequest("units"), async (req, res) => {
  try {
    if (!validateUnitId(req, res)) return;

    const unit = await Unit.findById(req.params.id)
      .populate("assignedVendor", "name email")
      .populate("assignedBooking", "bookingId farmer service status");

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Mobile unit not found."
      });
    }

    return res.status(200).json({
      success: true,
      unit
    });
  } catch (error) {
    return handleError(res, error, "Get unit");
  }
});

// =====================================
// UPDATE MOBILE UNIT
// PUT /api/units/:id
// =====================================

router.put("/:id", permissionForRequest("units"), async (req, res) => {
  try {
    if (!validateUnitId(req, res)) return;

    const body = req.body || {};

    const allowedFields = [
      "name",
      "vehicleNumber",
      "unitType",
      "capacity",
      "capacityUnit",
      "services",
      "status",
      "currentLocation",
      "operatorName",
      "contactNumber",
      "lastServiceDate",
      "notes"
    ];

    const suppliedFields = Object.keys(body);

    if (
      suppliedFields.length === 0 ||
      suppliedFields.some(field => !allowedFields.includes(field))
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide valid mobile unit fields to update."
      });
    }

    const updates = {};

    for (const field of suppliedFields) {
      const value = body[field];

      if (field === "name") {
        const error = validateText(value, "Unit name", true, 150);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates.name = value.trim();
      }

      if (field === "vehicleNumber") {
        const error = validateText(value, "Vehicle number", true, 30);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates.vehicleNumber = value.trim().toUpperCase();
      }

      if (field === "unitType") {
        const error = validateText(value, "Unit type", true, 100);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates.unitType = value.trim();
      }

      if (field === "capacity") {
        const error = validateNumber(value, "Capacity");

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates.capacity = value;
      }

      if (field === "capacityUnit") {
        if (!ALLOWED_CAPACITY_UNITS.includes(value)) {
          return res.status(400).json({
            success: false,
            message: "Invalid capacity unit."
          });
        }

        updates.capacityUnit = value;
      }

      if (field === "services") {
        const error = validateServices(value);

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates.services = value;
      }

      if (field === "status") {
        if (!ALLOWED_STATUSES.includes(value)) {
          return res.status(400).json({
            success: false,
            message: "Invalid mobile unit status."
          });
        }

        updates.status = value;
      }

      if (field === "currentLocation") {
        if (
          !value ||
          typeof value !== "object" ||
          Array.isArray(value)
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid current location."
          });
        }

        for (const [locationField, label] of [
          ["village", "Village"],
          ["district", "District"],
          ["state", "State"]
        ]) {
          if (value[locationField] !== undefined) {
            const error = validateLocationText(
              value[locationField],
              label
            );

            if (error) {
              return res.status(400).json({
                success: false,
                message: error
              });
            }
          }
        }

        if (value.latitude !== undefined && value.latitude !== null) {
          const error = validateNumber(
            value.latitude,
            "Latitude",
            -90,
            90
          );

          if (error) {
            return res.status(400).json({
              success: false,
              message: error
            });
          }
        }

        if (value.longitude !== undefined && value.longitude !== null) {
          const error = validateNumber(
            value.longitude,
            "Longitude",
            -180,
            180
          );

          if (error) {
            return res.status(400).json({
              success: false,
              message: error
            });
          }
        }

        const locationFields = [
          "village",
          "district",
          "state",
          "latitude",
          "longitude"
        ];

        if (
          Object.keys(value).length === 0 ||
          Object.keys(value).some(
            key => !locationFields.includes(key)
          )
        ) {
          return res.status(400).json({
            success: false,
            message: "Provide valid location fields."
          });
        }

        updates.currentLocation = value;
      }

      if (field === "operatorName") {
        const error = validateText(
          value,
          "Operator name",
          false,
          150
        );

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates.operatorName = value.trim();
      }

      if (field === "contactNumber") {
        const error = validateText(
          value,
          "Contact number",
          false,
          30
        );

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates.contactNumber = value.trim();
      }

      if (field === "notes") {
        const error = validateText(
          value,
          "Notes",
          false,
          2000
        );

        if (error) {
          return res.status(400).json({
            success: false,
            message: error
          });
        }

        updates.notes = value.trim();
      }

      if (field === "lastServiceDate") {
        if (value === null || value === "") {
          updates.lastServiceDate = null;
        } else {
          const parsedDate = new Date(value);

          if (Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({
              success: false,
              message: "Invalid last service date."
            });
          }

          updates.lastServiceDate = parsedDate;
        }
      }
    }

    // Protect status changes when active processing jobs exist.
    if (updates.status !== undefined) {
      const existingUnit = await Unit.findById(req.params.id)
        .select("status");

      if (!existingUnit) {
        return res.status(404).json({
          success: false,
          message: "Mobile unit not found."
        });
      }

      const activeJobs = await getActiveProcessingJobs(req.params.id);

      const statusError = getActiveJobStatusError(
        activeJobs,
        updates.status,
        existingUnit.status
      );

      if (statusError) {
        return res.status(409).json({
          success: false,
          message: statusError
        });
      }
    }

    const unit = await Unit.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      {
        new: true,
        runValidators: true
      }
    );

    if (!unit) {
      return res.status(404).json({
        success: false,
        message: "Mobile unit not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Mobile unit updated successfully.",
      unit
    });
  } catch (error) {
    return handleError(res, error, "Update unit");
  }
});

// =====================================
// UPDATE UNIT STATUS
// PATCH /api/units/:id/status
// =====================================

router.patch(
  "/:id/status",
  permissionForRequest("units"),
  async (req, res) => {
    try {
      if (!validateUnitId(req, res)) return;

      const status = req.body?.status;

      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid mobile unit status."
        });
      }

      const existingUnit = await Unit.findById(req.params.id);

      if (!existingUnit) {
        return res.status(404).json({
          success: false,
          message: "Mobile unit not found."
        });
      }

      const activeJobs = await getActiveProcessingJobs(req.params.id);

      const statusError = getActiveJobStatusError(
        activeJobs,
        status,
        existingUnit.status
      );

      if (statusError) {
        return res.status(409).json({
          success: false,
          message: statusError
        });
      }

      const unit = await Unit.findByIdAndUpdate(
        req.params.id,
        { $set: { status } },
        { new: true, runValidators: true }
      );

      if (!unit) {
        return res.status(404).json({
          success: false,
          message: "Mobile unit not found."
        });
      }

      return res.status(200).json({
        success: true,
        message: "Unit status updated successfully.",
        unit
      });
    } catch (error) {
      return handleError(res, error, "Update unit status");
    }
  }
);

// =====================================
// UPDATE UNIT LOCATION
// PATCH /api/units/:id/location
// =====================================

router.patch(
  "/:id/location",
  permissionForRequest("units"),
  async (req, res) => {
    try {
      if (!validateUnitId(req, res)) return;

      const body = req.body || {};

      const allowedFields = [
        "village",
        "district",
        "state",
        "latitude",
        "longitude"
      ];

      const suppliedFields = Object.keys(body);

      if (
        suppliedFields.length === 0 ||
        suppliedFields.some(field => !allowedFields.includes(field))
      ) {
        return res.status(400).json({
          success: false,
          message: "Provide valid location fields."
        });
      }

      const locationUpdates = {};

      for (const field of suppliedFields) {
        const value = body[field];

        if (["village", "district", "state"].includes(field)) {
          const error = validateLocationText(value, field);

          if (error) {
            return res.status(400).json({
              success: false,
              message: error
            });
          }

          locationUpdates[`currentLocation.${field}`] = value.trim();
        } else {
          if (value !== null) {
            const error = field === "latitude"
              ? validateNumber(value, "Latitude", -90, 90)
              : validateNumber(value, "Longitude", -180, 180);

            if (error) {
              return res.status(400).json({
                success: false,
                message: error
              });
            }
          }

          locationUpdates[`currentLocation.${field}`] = value;
        }
      }

      const unit = await Unit.findByIdAndUpdate(
        req.params.id,
        { $set: locationUpdates },
        { new: true, runValidators: true }
      );

      if (!unit) {
        return res.status(404).json({
          success: false,
          message: "Mobile unit not found."
        });
      }

      return res.status(200).json({
        success: true,
        message: "Unit location updated successfully.",
        unit
      });
    } catch (error) {
      return handleError(res, error, "Update unit location");
    }
  }
);

// =====================================
// ASSIGN / UNASSIGN VENDOR AND BOOKING
// PATCH /api/units/:id/assign
// =====================================

router.patch(
  "/:id/assign",
  permissionForRequest("units"),
  async (req, res) => {
    try {
      if (!validateUnitId(req, res)) return;

      const body = req.body || {};
      const allowedFields = ["vendorId", "bookingId"];
      const suppliedFields = Object.keys(body);

      if (
        suppliedFields.length === 0 ||
        suppliedFields.some(field => !allowedFields.includes(field))
      ) {
        return res.status(400).json({
          success: false,
          message: "Provide vendorId and/or bookingId."
        });
      }

      const unit = await Unit.findById(req.params.id);

      if (!unit) {
        return res.status(404).json({
          success: false,
          message: "Mobile unit not found."
        });
      }

      const currentVendorId = unit.assignedVendor
        ? unit.assignedVendor.toString()
        : null;

      const currentBookingId = unit.assignedBooking
        ? unit.assignedBooking.toString()
        : null;

      let nextVendorId = currentVendorId;
      let nextBookingId = currentBookingId;

      if (body.vendorId !== undefined) {
        if (body.vendorId === null || body.vendorId === "") {
          nextVendorId = null;
        } else {
          if (
            typeof body.vendorId !== "string" ||
            !validId(body.vendorId)
          ) {
            return res.status(400).json({
              success: false,
              message: "Invalid vendor ID."
            });
          }

          nextVendorId = body.vendorId;
        }
      }

      if (body.bookingId !== undefined) {
        if (body.bookingId === null || body.bookingId === "") {
          nextBookingId = null;
        } else {
          if (
            typeof body.bookingId !== "string" ||
            !validId(body.bookingId)
          ) {
            return res.status(400).json({
              success: false,
              message: "Invalid booking ID."
            });
          }

          nextBookingId = body.bookingId;
        }
      }

      // Prevent reassignment or unassignment during active processing.
      const assignmentsChanged =
        nextVendorId !== currentVendorId ||
        nextBookingId !== currentBookingId;

      if (assignmentsChanged) {
        const activeJobs = await getActiveProcessingJobs(req.params.id);

        if (activeJobs.length > 0) {
          return res.status(409).json({
            success: false,
            message:
              "Cannot change vendor or booking assignments while this " +
              "unit has pending or in-progress processing work."
          });
        }
      }

      let vendor = null;

      if (nextVendorId) {
        vendor = await User.findOne({
          _id: nextVendorId,
          role: "vendor",
          vendorApprovalStatus: "approved",
          isActive: true
        });

        if (!vendor) {
          return res.status(404).json({
            success: false,
            message: "Approved and active vendor not found."
          });
        }
      }

      let booking = null;

      if (nextBookingId) {
        booking = await Booking.findById(nextBookingId);

        if (!booking) {
          return res.status(404).json({
            success: false,
            message: "Booking not found."
          });
        }

        if (!nextVendorId) {
          return res.status(400).json({
            success: false,
            message: "Assign an approved vendor before assigning a booking."
          });
        }

        if (
          !booking.vendorId ||
          booking.vendorId.toString() !== nextVendorId
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Booking must belong to the vendor assigned to this unit."
          });
        }
      }

      unit.assignedVendor = vendor ? vendor._id : null;
      unit.assignedBooking = booking ? booking._id : null;

      if (nextVendorId || nextBookingId) {
        if (
          unit.status === "Available" ||
          unit.status === "Assigned"
        ) {
          unit.status = "Assigned";
        }
      } else if (unit.status === "Assigned") {
        unit.status = "Available";
      }

      await unit.save();

      await unit.populate([
        { path: "assignedVendor", select: "name email" },
        {
          path: "assignedBooking",
          select: "bookingId farmer service status"
        }
      ]);

      return res.status(200).json({
        success: true,
        message: "Unit assignments updated successfully.",
        unit
      });
    } catch (error) {
      return handleError(res, error, "Assign unit");
    }
  }
);

// =====================================
// DELETE MOBILE UNIT
// DELETE /api/units/:id
// =====================================

router.delete(
  "/:id",
  permissionForRequest("units"),
  async (req, res) => {
    try {
      if (!validateUnitId(req, res)) return;

      const unit = await Unit.findById(req.params.id);

      if (!unit) {
        return res.status(404).json({
          success: false,
          message: "Mobile unit not found."
        });
      }

      const [linkedBooking, linkedProcessingJob] = await Promise.all([
        unit.assignedBooking
          ? Booking.findById(unit.assignedBooking).select("_id")
          : Promise.resolve(null),

        ProcessingJob.findOne({
          unit: unit._id
        }).select("_id")
      ]);

      if (linkedBooking || linkedProcessingJob) {
        return res.status(409).json({
          success: false,
          message:
            "Cannot delete this unit while it is linked to a booking " +
            "or processing job. Unassign or complete the related work first."
        });
      }

      await unit.deleteOne();

      return res.status(200).json({
        success: true,
        message: "Mobile unit deleted successfully."
      });
    } catch (error) {
      return handleError(res, error, "Delete unit");
    }
  }
);

module.exports = router;
