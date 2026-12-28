
const express = require("express");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Service = require("../models/Service");
const Farmer = require("../models/Farmer");
const ProcessingJob = require("../models/ProcessingJob");

const {
  protect,
  moduleAccess,
  allowRoles,
  permissionForRequest
} = require("../middleware/authMiddleware");

const {
  sendBookingConfirmationEmail
} = require("../utils/emailService");

const router = express.Router();

const ALLOWED_BOOKING_STATUSES = [
  "Pending",
  "Confirmed",
  "In Progress",
  "Completed",
  "Cancelled"
];

const ALLOWED_QUANTITY_UNITS = ["kg", "quintal", "batch"];

function isValidQuantity(value) {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return false;
  }

  if (typeof value === "string" && !value.trim()) {
    return false;
  }

  const quantity = Number(value);

  return Number.isFinite(quantity) && quantity > 0;
}

// =====================================
// STAFF / ADMIN - VIEW ALL BOOKINGS
// =====================================
router.get(
  "/",
  protect,
  moduleAccess("bookings"),
  permissionForRequest("bookings"),
  async (req, res) => {
    try {
      const bookings = await Booking.find()
        .populate("vendorId", "name email vendorApprovalStatus isActive")
        .sort({ createdAt: -1 });

      return res.json({
        success: true,
        count: bookings.length,
        bookings
      });
    } catch (error) {
      console.error("Fetch bookings error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch bookings"
      });
    }
  }
);

// =====================================
// STAFF / ADMIN - CREATE BOOKING
// =====================================
router.post(
  "/",
  protect,
  moduleAccess("bookings"),
  permissionForRequest("bookings"),
  async (req, res) => {
    try {
      const {
        farmer,
        farmerId,
        service,
        quantity,
        crop,
        village,
        date,
        assignedUnit,
        status
      } = req.body;

      if (
        typeof farmer !== "string" ||
        !farmer.trim() ||
        typeof farmerId !== "string" ||
        !mongoose.isValidObjectId(farmerId) ||
        typeof service !== "string" ||
        !service.trim() ||
        !isValidQuantity(quantity) ||
        typeof village !== "string" ||
        !village.trim() ||
        typeof date !== "string" ||
        !date.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid required booking details"
        });
      }

      if (crop !== undefined && typeof crop !== "string") {
        return res.status(400).json({
          success: false,
          message: "Crop must be a string"
        });
      }

      if (
        assignedUnit !== undefined &&
        typeof assignedUnit !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Assigned unit must be a string"
        });
      }

      const bookingStatus = status || "Pending";

      if (!ALLOWED_BOOKING_STATUSES.includes(bookingStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking status"
        });
      }

      // Resolve the service from the approved catalogue.
      const selectedService = await Service.findOne({
        name: service.trim()
      }).collation({
        locale: "en",
        strength: 2
      });

      if (!selectedService) {
        return res.status(400).json({
          success: false,
          message: "The selected service could not be found."
        });
      }

      if (selectedService.status !== "Active") {
        return res.status(409).json({
          success: false,
          message: "This service is not currently available for booking."
        });
      }

      const farmerRecord = await Farmer.findById(farmerId).select("_id");

      if (!farmerRecord) {
        return res.status(404).json({
          success: false,
          message: "Farmer profile not found"
        });
      }

      const booking = await Booking.create({
        bookingId: `BK${Date.now()}${Math.floor(Math.random() * 1000)}`,
        farmer: farmer.trim(),
        farmerId: String(farmerId),
        service: selectedService.name,
        quantity: Number(quantity),
        quantityUnit: selectedService.unit || "kg",
        crop: crop?.trim() || "",
        village: village.trim(),
        date: date.trim(),
        assignedUnit: assignedUnit || "",
        status: bookingStatus
      });

      return res.status(201).json({
        success: true,
        message: "Booking created successfully",
        booking
      });
    } catch (error) {
      console.error("Create booking error:", error);

      if (
        error.name === "ValidationError" ||
        error.name === "CastError"
      ) {
        return res.status(400).json({
          success: false,
          message: "Please check your booking details and try again."
        });
      }

      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "A booking with this identifier already exists"
        });
      }

      return res.status(500).json({
        success: false,
        message: "Unable to create booking"
      });
    }
  }
);

// =====================================
// CUSTOMER - CREATE OWN BOOKING
// =====================================
router.post(
  "/customer",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    let idempotencyKey;

    try {
      idempotencyKey = req.get("Idempotency-Key");

      if (
        typeof idempotencyKey !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          idempotencyKey
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "A valid Idempotency-Key header is required."
        });
      }

      const existingBooking = await Booking.findOne({
        customerId: req.user._id,
        idempotencyKey
      });

      if (existingBooking) {
        return res.status(200).json({
          success: true,
          message: "This booking request was already processed.",
          booking: existingBooking,
          duplicate: true
        });
      }

      const {
        service,
        quantity,
        crop,
        village,
        date
      } = req.body;

      if (
        typeof service !== "string" ||
        !service.trim() ||
        !isValidQuantity(quantity) ||
        typeof village !== "string" ||
        !village.trim() ||
        typeof date !== "string" ||
        !date.trim() ||
        (crop !== undefined && typeof crop !== "string")
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid service, quantity, village and date."
        });
      }

      // Customers can book only fully Active services.
      const selectedService = await Service.findOne({
        name: service.trim()
      }).collation({
        locale: "en",
        strength: 2
      });

      if (!selectedService) {
        return res.status(400).json({
          success: false,
          message: "The selected service could not be found."
        });
      }

      if (selectedService.status !== "Active") {
        return res.status(409).json({
          success: false,
          message: "This service is not currently available for booking."
        });
      }

      const booking = await Booking.create({
        bookingId: `BK${Date.now()}${Math.floor(Math.random() * 1000)}`,
        customerId: req.user._id,
        idempotencyKey,
        farmer: req.user.name,
        farmerId: req.user._id.toString(),
        service: selectedService.name,
        quantity: Number(quantity),
        quantityUnit: selectedService.unit || "kg",
        crop: crop?.trim() || "",
        village: village.trim(),
        date: date.trim(),
        status: "Pending"
      });

      // Diagnostic logging for automatic confirmation email.
      console.log(
        "[BOOKING EMAIL] Attempting:",
        booking.bookingId
      );

      console.log(
        "[BOOKING EMAIL] Recipient available:",
        Boolean(req.user.email)
      );

      // Send confirmation only after successful booking creation.
      // Email failure must not invalidate the booking.
      try {
        const emailResult = await sendBookingConfirmationEmail(
          req.user.email,
          req.user.name,
          booking
        );

        console.log("[BOOKING EMAIL] SMTP result:", {
          messageId: emailResult?.messageId,
          accepted: emailResult?.accepted,
          rejected: emailResult?.rejected
        });
      } catch (emailError) {
        console.error(
          "[BOOKING EMAIL] Failed:",
          emailError
        );
      }

      return res.status(201).json({
        success: true,
        message: "Customer booking created successfully.",
        booking,
        duplicate: false
      });
    } catch (error) {
      console.error("Customer booking error:", error);

      if (error.code === 11000 && idempotencyKey) {
        try {
          const existingBooking = await Booking.findOne({
            customerId: req.user._id,
            idempotencyKey
          });

          if (existingBooking) {
            return res.status(200).json({
              success: true,
              message: "This booking request was already processed.",
              booking: existingBooking,
              duplicate: true
            });
          }
        } catch (lookupError) {
          console.error(
            "Duplicate booking recovery lookup failed:",
            lookupError
          );
        }

        return res.status(409).json({
          success: false,
          message: "A booking with this identifier already exists."
        });
      }

      if (
        error.name === "ValidationError" ||
        error.name === "CastError"
      ) {
        return res.status(400).json({
          success: false,
          message: "Please check your booking details and try again."
        });
      }

      return res.status(500).json({
        success: false,
        message: "Unable to create customer booking."
      });
    }
  }
);

// =====================================
// CUSTOMER - VIEW OWN BOOKINGS
// =====================================
router.get(
  "/customer/my-bookings",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const bookings = await Booking.find({
        customerId: req.user._id
      }).sort({ createdAt: -1 });

      return res.json({
        success: true,
        count: bookings.length,
        bookings
      });
    } catch (error) {
      console.error("Customer bookings error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch customer bookings"
      });
    }
  }
);


// =====================================
// STAFF / ADMIN - UPDATE BOOKING
// =====================================
router.put(
  "/:id",
  protect,
  moduleAccess("bookings"),
  permissionForRequest("bookings"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking ID"
        });
      }

      const allowedFields = [
        "farmer",
        "farmerId",
        "service",
        "quantity",
        "quantityUnit",
        "crop",
        "village",
        "date",
        "assignedUnit",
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
          message: "No valid booking details provided"
        });
      }

      // Validate text fields before database lookups.
      for (const field of ["farmer", "service", "village"]) {
        if (
          updates[field] !== undefined &&
          (
            typeof updates[field] !== "string" ||
            !updates[field].trim()
          )
        ) {
          return res.status(400).json({
            success: false,
            message: `${field} must be a non-empty string`
          });
        }
      }

      for (const field of ["crop", "assignedUnit"]) {
        if (
          updates[field] !== undefined &&
          typeof updates[field] !== "string"
        ) {
          return res.status(400).json({
            success: false,
            message: `${field} must be a string`
          });
        }
      }

      if (updates.farmer !== undefined) {
        updates.farmer = updates.farmer.trim();
      }

      if (updates.service !== undefined) {
        updates.service = updates.service.trim();
      }

      if (updates.village !== undefined) {
        updates.village = updates.village.trim();
      }

      // Validate quantity.
      if (updates.quantity !== undefined) {
        if (!isValidQuantity(updates.quantity)) {
          return res.status(400).json({
            success: false,
            message: "Quantity must be greater than zero"
          });
        }

        updates.quantity = Number(updates.quantity);
      }

      // Validate quantity unit.
      if (
        updates.quantityUnit !== undefined &&
        !ALLOWED_QUANTITY_UNITS.includes(updates.quantityUnit)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid quantity unit"
        });
      }

      // Validate booking status.
      if (
        updates.status !== undefined &&
        !ALLOWED_BOOKING_STATUSES.includes(updates.status)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking status"
        });
      }

      // Validate farmer ID format before database access.
      if (updates.farmerId !== undefined) {
        if (
          typeof updates.farmerId !== "string" ||
          !updates.farmerId.trim() ||
          !mongoose.isValidObjectId(updates.farmerId.trim())
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid farmer ID"
          });
        }

        updates.farmerId = updates.farmerId.trim();
      }

      // Processing-related booking details must remain consistent
      // after Processing Jobs have been created.
      const protectedFields = [
        "farmer",
        "farmerId",
        "service",
        "quantity",
        "quantityUnit",
        "crop"
      ];

      const changingProcessingData = protectedFields.some(
        field => updates[field] !== undefined
      );

      let existingBooking = null;

      // Load the booking only when its existing data is required.
      if (changingProcessingData) {
        existingBooking = await Booking.findById(req.params.id);

        if (!existingBooking) {
          return res.status(404).json({
            success: false,
            message: "Booking not found"
          });
        }

        const linkedProcessingJob = await ProcessingJob.exists({
          booking: existingBooking._id
        });

        if (linkedProcessingJob) {
          return res.status(409).json({
            success: false,
            message:
              "This booking has linked processing jobs. Its farmer, service, quantity and crop details cannot be changed."
          });
        }
      }

      // Preserve the existing customer/farmer reference rules.
      if (updates.farmerId !== undefined) {
        if (!existingBooking) {
          existingBooking = await Booking.findById(req.params.id);
        }

        if (!existingBooking) {
          return res.status(404).json({
            success: false,
            message: "Booking not found"
          });
        }

        if (existingBooking.customerId) {
          const expectedCustomerId =
            existingBooking.customerId.toString();

          if (updates.farmerId !== expectedCustomerId) {
            return res.status(400).json({
              success: false,
              message:
                "Customer booking farmer reference cannot be changed"
            });
          }
        } else {
          const farmerRecord = await Farmer.findById(
            updates.farmerId
          ).select("_id");

          if (!farmerRecord) {
            return res.status(404).json({
              success: false,
              message: "Farmer profile not found"
            });
          }
        }
      }

      const booking = await Booking.findByIdAndUpdate(
        req.params.id,
        updates,
        {
          new: true,
          runValidators: true
        }
      );

      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found"
        });
      }

      return res.json({
        success: true,
        message: "Booking updated successfully",
        booking
      });
    } catch (error) {
      console.error("Update booking error:", error);

      if (
        error.name === "ValidationError" ||
        error.name === "CastError"
      ) {
        return res.status(400).json({
          success: false,
          message: "Please check your booking details and try again."
        });
      }

      return res.status(500).json({
        success: false,
        message: "Unable to update booking"
      });
    }
  }
);


// =====================================
// STAFF / ADMIN - DELETE BOOKING
// =====================================
router.delete(
  "/:id",
  protect,
  moduleAccess("bookings"),
  permissionForRequest("bookings"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking ID"
        });
      }

      // Preserve processing history.
      // A booking with linked processing jobs cannot be deleted.
      const linkedProcessingJob = await ProcessingJob.exists({
        booking: req.params.id
      });

      if (linkedProcessingJob) {
        return res.status(409).json({
          success: false,
          message: "This booking cannot be deleted because it has linked processing jobs."
        });
      }

      const booking = await Booking.findByIdAndDelete(req.params.id);

      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found"
        });
      }

      return res.json({
        success: true,
        message: "Booking deleted successfully"
      });
    } catch (error) {
      console.error("Delete booking error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to delete booking"
      });
    }
  }
);

module.exports = router;
