const express = require("express");
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Service = require("../models/Service");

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

function buildLegacyVillage(location = {}) {
  return [
    location.village,
    location.district,
    location.state,
    location.pinCode
  ]
    .filter(Boolean)
    .join(", ");
}

function validateFarmLocation(location) {
  if (
    !location ||
    typeof location !== "object" ||
    Array.isArray(location)
  ) {
    return "Farm location details are required.";
  }

  const requiredFields = [
    "state",
    "district",
    "village",
    "pinCode",
    "address",
    "landmark"
  ];

  for (const field of requiredFields) {
    if (
      typeof location[field] !== "string" ||
      !location[field].trim()
    ) {
      return `Please provide the farm ${field}.`;
    }
  }

  if (!/^\d{6}$/.test(location.pinCode.trim())) {
    return "Enter a valid six-digit PIN code.";
  }

  const latitudeProvided =
    location.latitude !== undefined &&
    location.latitude !== null &&
    location.latitude !== "";

  const longitudeProvided =
    location.longitude !== undefined &&
    location.longitude !== null &&
    location.longitude !== "";

  if (latitudeProvided !== longitudeProvided) {
    return "Latitude and longitude must be provided together.";
  }

  if (latitudeProvided) {
    const latitude = Number(location.latitude);
    const longitude = Number(location.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180
    ) {
      return "The GPS coordinates are invalid.";
    }
  }

  if (
    location.mapsLink &&
    !/^https:\/\/(www\.google\.com\/maps|maps\.google\.com\/|maps\.app\.goo\.gl\/|goo\.gl\/maps\/)/i.test(
      location.mapsLink.trim()
    )
  ) {
    return "Please provide a valid Google Maps link.";
  }

  return null;
}

async function notifyBookingStatusChange(booking, previousStatus) {
  if (
    !booking ||
    !booking.customerId ||
    !booking.status ||
    booking.status === previousStatus
  ) {
    return;
  }

  const statusMessages = {
    Pending: {
      title: "Booking status updated",
      message: "Your booking is now pending review."
    },
    Confirmed: {
      title: "Booking confirmed",
      message: "Your booking has been confirmed by the HarvestIQ team."
    },
    "In Progress": {
      title: "Booking in progress",
      message: "Work on your booking is now in progress."
    },
    Completed: {
      title: "Booking completed",
      message: "Your booking has been marked as completed."
    },
    Cancelled: {
      title: "Booking cancelled",
      message: "Your booking has been marked as cancelled."
    }
  };

  const notification = statusMessages[booking.status];

  if (!notification) {
    return;
  }

  await createCustomerNotification({
    customerId: booking.customerId,
    type: "booking",
    title: notification.title,
    message: `${notification.message} Booking ID: ${booking.bookingId || booking._id}.`,
    relatedBooking: booking._id
  });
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
        .populate(
          "vendorId",
          "name email vendorApprovalStatus isActive"
        )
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
        message: "Unable to fetch bookings."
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
        quantityUnit,
        crop,
        village,
        farmLocation,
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
          message: "Please provide all required booking details."
        });
      }

      if (
        !Number.isFinite(Number(quantity)) ||
        Number(quantity) <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Quantity must be greater than zero."
        });
      }

      const booking = await Booking.create({
        bookingId: `BK${Date.now()}${Math.floor(Math.random() * 1000)}`,
        farmer: farmer.trim(),
        farmerId: String(farmerId),
        service: service.trim(),
        quantity: Number(quantity),
        quantityUnit: quantityUnit || "kg",
        crop: crop || "",
        village: village.trim(),
        farmLocation: farmLocation || {},
        date,
        assignedUnit: assignedUnit || "",
        status: status || "Pending"
      });

      return res.status(201).json({
        success: true,
        message: "Booking created successfully.",
        booking
      });
    } catch (error) {
      console.error("Create booking error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to create booking."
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
  farmLocation,
  date,
  paymentMethod
} = req.body;

      if (
        typeof service !== "string" ||
        !service.trim() ||
        quantity === undefined ||
        !Number.isFinite(Number(quantity)) ||
        Number(quantity) < 0.01 ||
        typeof date !== "string" ||
        !date.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid service, quantity and date."
        });
      }

      if (!["UPI", "Card", "Cash on Delivery"].includes(paymentMethod)) {
  return res.status(400).json({
    success: false,
    message: "Please select a valid payment method."
  });
      }
      const locationError = validateFarmLocation(farmLocation);

      if (locationError) {
        return res.status(400).json({
          success: false,
          message: locationError
        });
      }

      const activeService = await Service.findOne({
        name: service.trim(),
        status: "Active"
      }).collation({
        locale: "en",
        strength: 2
      });

      if (!activeService) {
        return res.status(400).json({
          success: false,
          message:
            "This service is unavailable. Please select an active service."
        });
      }

      const legacyVillage =
        buildLegacyVillage(farmLocation) ||
        farmLocation.address.trim();

      const booking = await Booking.create({
        bookingId: `BK${Date.now()}${Math.floor(Math.random() * 1000)}`,
        customerId: req.user._id,
        farmer: req.user.name,
        farmerId: req.user._id.toString(),
        service: activeService.name,
        quantity: Number(quantity),
        quantityUnit: activeService.unit || "kg",
        crop: typeof crop === "string" ? crop.trim() : "",
        village: legacyVillage,
        farmLocation: {
          farmName: farmLocation.farmName || "",
          state: farmLocation.state.trim(),
          district: farmLocation.district.trim(),
          village: farmLocation.village.trim(),
          pinCode: farmLocation.pinCode.trim(),
          address: farmLocation.address.trim(),
          landmark: farmLocation.landmark.trim(),
          directions: farmLocation.directions || "",
          latitude:
            farmLocation.latitude === "" ||
            farmLocation.latitude == null
              ? null
              : Number(farmLocation.latitude),
          longitude:
            farmLocation.longitude === "" ||
            farmLocation.longitude == null
              ? null
              : Number(farmLocation.longitude),
          mapsLink: farmLocation.mapsLink || ""
        },
        date: date.trim(),
paymentMethod,
paymentStatus: "Pending",
status: "Pending"
      });

      await createCustomerNotification({
        customerId: req.user._id,
        type: "booking",
        title: "Booking request received",
        message: `Your booking for ${activeService.name} has been received successfully. Your booking ID is ${booking.bookingId}. The team will review it shortly.`,
        relatedBooking: booking._id
      });

      return res.status(201).json({
        success: true,
        message: "Customer booking created successfully.",
        booking
      });
    } catch (error) {
      console.error("Customer booking error:", error);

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
        message: "Unable to fetch customer bookings."
      });
    }
  }
);

// =====================================
// CUSTOMER - REQUEST BOOKING CHANGE
// OR CANCELLATION
// =====================================

router.post(
  "/customer/:id/request",
  protect,
  allowRoles("customer"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { requestType, message } = req.body;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking ID."
        });
      }

      if (!["Change", "Cancellation"].includes(requestType)) {
        return res.status(400).json({
          success: false,
          message: "Select a valid request type."
        });
      }

      if (
        typeof message !== "string" ||
        !message.trim() ||
        message.trim().length > 1000
      ) {
        return res.status(400).json({
          success: false,
          message: "Provide a message of up to 1000 characters."
        });
      }

      const booking = await Booking.findOne({
        _id: id,
        customerId: req.user._id
      });

      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found in your account."
        });
      }

      if (
        ["Completed", "Cancelled"].includes(booking.status)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Requests are unavailable for completed or cancelled bookings."
        });
      }

      const pendingRequest = booking.customerRequests.find(
        request => request.status === "Pending"
      );

      if (pendingRequest) {
        return res.status(409).json({
          success: false,
          message:
            "You already have a pending request for this booking."
        });
      }

      booking.customerRequests.push({
        requestType,
        message: message.trim(),
        status: "Pending",
        requestedAt: new Date()
      });

      await booking.save();

      return res.status(201).json({
        success: true,
        message: "Your request has been submitted for review.",
        booking
      });
    } catch (error) {
      console.error("Customer booking request error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to submit your booking request."
      });
    }
  }
);

// =====================================
// STAFF / ADMIN - REVIEW CUSTOMER REQUEST
// =====================================

router.patch(
  "/:id/customer-requests/:requestId/review",
  protect,
  moduleAccess("bookings"),
  permissionForRequest("bookings"),
  async (req, res) => {
    try {
      const { id, requestId } = req.params;
      const { status, adminNote = "" } = req.body;

      if (
        !mongoose.isValidObjectId(id) ||
        !mongoose.isValidObjectId(requestId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking or request ID."
        });
      }

      if (!["Approved", "Rejected"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Choose Approved or Rejected."
        });
      }

      if (
        typeof adminNote !== "string" ||
        adminNote.trim().length > 1000
      ) {
        return res.status(400).json({
          success: false,
          message: "The team note must be 1000 characters or fewer."
        });
      }

      const booking = await Booking.findById(id);

      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found."
        });
      }

      const customerRequest = booking.customerRequests.id(requestId);

      if (!customerRequest) {
        return res.status(404).json({
          success: false,
          message: "Customer request not found."
        });
      }

      if (customerRequest.status !== "Pending") {
        return res.status(409).json({
          success: false,
          message:
            "This customer request has already been reviewed."
        });
      }

      if (
        booking.status === "Completed" ||
        booking.status === "Cancelled"
      ) {
        return res.status(409).json({
          success: false,
          message:
            "Requests cannot be reviewed for completed or cancelled bookings."
        });
      }

      customerRequest.status = status;
      customerRequest.adminNote = adminNote.trim();
      customerRequest.reviewedAt = new Date();

      if (
        status === "Approved" &&
        customerRequest.requestType === "Cancellation"
      ) {
        booking.status = "Cancelled";
      }

      await booking.save();

      const requestDescription =
        customerRequest.requestType.toLowerCase();

      const noteText = adminNote.trim()
        ? ` Team note: ${adminNote.trim()}`
        : "";

      const bookingReference =
        booking.bookingId || booking._id;

      const decisionMessage =
        status === "Approved" &&
        customerRequest.requestType === "Cancellation"
          ? `Your cancellation request for booking ${bookingReference} has been approved, and your booking is now cancelled.${noteText}`
          : `Your ${requestDescription} request for booking ${bookingReference} has been ${status.toLowerCase()}.${noteText}`;

      await createCustomerNotification({
        customerId: booking.customerId,
        type: "booking",
        title:
          status === "Approved"
            ? `${customerRequest.requestType} request approved`
            : `${customerRequest.requestType} request rejected`,
        message: decisionMessage,
        relatedBooking: booking._id
      });

      return res.json({
        success: true,
        message: `Customer ${requestDescription} request ${status.toLowerCase()}.`,
        booking,
        customerRequest
      });
    } catch (error) {
      console.error(
        "Review customer booking request error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Unable to review the customer request."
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
          message: "Invalid booking ID."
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
        "farmLocation",
        "date",
        "assignedUnit",
        "status"
      ];

      const updates = {};

      allowedFields.forEach(field => {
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
            message: "Quantity must be greater than zero."
          });
        }
      }

      if (
        updates.quantityUnit !== undefined &&
        !["kg", "quintal", "batch"].includes(updates.quantityUnit)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid quantity unit."
        });
      }

      if (updates.farmer !== undefined) {
        if (typeof updates.farmer !== "string") {
          return res.status(400).json({
            success: false,
            message: "Invalid farmer name."
          });
        }

        updates.farmer = updates.farmer.trim();
      }

      if (updates.farmerId !== undefined) {
        updates.farmerId = String(updates.farmerId);
      }

      if (updates.service !== undefined) {
        if (typeof updates.service !== "string") {
          return res.status(400).json({
            success: false,
            message: "Invalid service name."
          });
        }

        updates.service = updates.service.trim();
      }

      if (updates.village !== undefined) {
        if (typeof updates.village !== "string") {
          return res.status(400).json({
            success: false,
            message: "Invalid village."
          });
        }

        updates.village = updates.village.trim();
      }

      const existingBooking = await Booking.findById(
        req.params.id
      );

      if (!existingBooking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found."
        });
      }

      const previousStatus = existingBooking.status;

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
          message: "Booking not found."
        });
      }

      await notifyBookingStatusChange(
        booking,
        previousStatus
      );

      return res.json({
        success: true,
        message: "Booking updated successfully.",
        booking
      });
    } catch (error) {
      console.error("Update booking error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update booking."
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
          message: "Invalid booking ID."
        });
      }

      const booking = await Booking.findByIdAndDelete(
        req.params.id
      );

      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found."
        });
      }

      return res.json({
        success: true,
        message: "Booking deleted successfully."
      });
    } catch (error) {
      console.error("Delete booking error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to delete booking."
      });
    }
  }
);

module.exports = router;
