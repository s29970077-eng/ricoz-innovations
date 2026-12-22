
const express = require("express");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Service = require("../models/Service");

const {
  protect,
  moduleAccess,
  allowRoles,
  permissionForRequest
} = require("../middleware/authMiddleware");

const router = express.Router();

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
        !farmer ||
        !farmerId ||
        !service ||
        quantity === undefined ||
        !village ||
        !date
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide all required booking details"
        });
      }

      if (
        !Number.isFinite(Number(quantity)) ||
        Number(quantity) <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Quantity must be greater than zero"
        });
      }

      const booking = await Booking.create({
        bookingId: `BK${Date.now()}${Math.floor(Math.random() * 1000)}`,
        farmer: farmer.trim(),
        farmerId: String(farmerId),
        service: service.trim(),
        quantity: Number(quantity),
        crop: crop || "",
        village: village.trim(),
        date,
        assignedUnit: assignedUnit || "",
        status: status || "Pending"
      });

      return res.status(201).json({
        success: true,
        message: "Booking created successfully",
        booking
      });
    } catch (error) {
      console.error("Create booking error:", error);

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
    try {
      const {
        service,
        quantity,
        crop,
        village,
        date
      } = req.body;

      // Validate required fields
      if (
        typeof service !== "string" ||
        !service.trim() ||
        quantity === undefined ||
        typeof village !== "string" ||
        !village.trim() ||
        typeof date !== "string" ||
        !date.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Service, quantity, village and date are required"
        });
      }

      // Validate quantity
      if (
        !Number.isFinite(Number(quantity)) ||
        Number(quantity) <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Quantity must be greater than zero"
        });
      }

      // Verify that the requested service exists and is active
      const serviceName = service.trim();

      const activeService = await Service.findOne({
        name: serviceName,
        status: "Active"
      }).collation({
        locale: "en",
        strength: 2
      });

      if (!activeService) {
        return res.status(400).json({
          success: false,
          message: "This service is unavailable. Please select an active service."
        });
      }

      // Create booking using authenticated customer's identity
      const booking = await Booking.create({
        bookingId: `BK${Date.now()}${Math.floor(Math.random() * 1000)}`,
        customerId: req.user._id,
        farmer: req.user.name,
        farmerId: req.user._id.toString(),
        service: activeService.name,
        quantity: Number(quantity),
        quantityUnit: activeService.unit || "kg",
        crop: crop || "",
        village: village.trim(),
        date: date.trim(),
        status: "Pending"
      });

      return res.status(201).json({
        success: true,
        message: "Customer booking created successfully",
        booking
      });
    } catch (error) {
      console.error("Customer booking error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to create customer booking"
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

      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      });

      if (updates.quantity !== undefined) {
        updates.quantity = Number(updates.quantity);

        if (
          !Number.isFinite(updates.quantity) ||
          updates.quantity <= 0
        ) {
          return res.status(400).json({
            success: false,
            message: "Quantity must be greater than zero"
          });
        }
      }

      if (updates.quantityUnit !== undefined) {
        if (!["kg", "quintal", "batch"].includes(updates.quantityUnit)) {
          return res.status(400).json({
            success: false,
            message: "Invalid quantity unit"
          });
        }
      }

      if (updates.farmer !== undefined) {
        updates.farmer = updates.farmer.trim();
      }

      if (updates.farmerId !== undefined) {
        updates.farmerId = String(updates.farmerId);
      }

      if (updates.service !== undefined) {
        updates.service = updates.service.trim();
      }

      if (updates.village !== undefined) {
        updates.village = updates.village.trim();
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
