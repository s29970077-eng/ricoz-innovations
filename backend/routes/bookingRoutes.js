const express = require("express");
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Service = require("../models/Service");
const Farmer = require("../models/Farmer");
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

const ALLOWED_QUANTITY_UNITS = [
  "kg",
  "quintal",
  "batch"
];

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

async function notifyBookingStatusChange(
  booking,
  previousStatus
) {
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
      message:
        "Your booking has been confirmed by the HarvestIQ team."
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
          message: "Please provide valid required booking details."
        });
      }

      if (
        crop !== undefined &&
        typeof crop !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Crop must be a string."
        });
      }

      if (
        assignedUnit !== undefined &&
        typeof assignedUnit !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Assigned unit must be a string."
        });
      }

      if (
        quantityUnit !== undefined &&
        !ALLOWED_QUANTITY_UNITS.includes(quantityUnit)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid quantity unit."
        });
      }

      const bookingStatus = status || "Pending";

      if (!ALLOWED_BOOKING_STATUSES.includes(bookingStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking status."
        });
      }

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
          message:
            "This service is not currently available for booking."
        });
      }

      const farmerRecord = await Farmer.findById(
        farmerId
      ).select("_id name");

      if (!farmerRecord) {
        return res.status(404).json({
          success: false,
          message: "Farmer profile not found."
        });
      }

      if (
        farmer.trim().toLowerCase() !==
        String(farmerRecord.name || "").trim().toLowerCase()
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Farmer name does not match the selected farmer profile."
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
        farmLocation: farmLocation || {},
        date: date.trim(),
        assignedUnit: assignedUnit || "",
        status: bookingStatus
      });

      return res.status(201).json({
        success: true,
        message: "Booking created successfully.",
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
          message: "A booking with this identifier already exists."
        });
      }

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
        farmLocation,
        date,
        paymentMethod
      } = req.body;

      if (
        typeof service !== "string" ||
        !service.trim() ||
        !isValidQuantity(quantity) ||
        typeof date !== "string" ||
        !date.trim() ||
        (crop !== undefined && typeof crop !== "string")
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid service, quantity and date."
        });
      }

      if (
        !["UPI", "Card", "Cash on Delivery"].includes(
          paymentMethod
        )
      ) {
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

      const hasApprovedPricing =
        activeService.pricingApprovalStatus === "approved" &&
        Number.isFinite(Number(activeService.approvedRate)) &&
        Number(activeService.approvedRate) > 0 &&
        ["kg", "quintal", "batch"].includes(activeService.approvedUnit);

      const bookingQuantity = Number(quantity);
      const bookingPriceUnit = hasApprovedPricing
        ? activeService.approvedUnit
        : (activeService.unit || "kg");

      const bookingPricePerUnit = hasApprovedPricing
        ? Number(activeService.approvedRate)
        : null;

      const bookingTotalAmount = hasApprovedPricing
        ? Math.round(
            (bookingPricePerUnit * bookingQuantity + Number.EPSILON) * 100
          ) / 100
        : null;

      const legacyVillage =
        buildLegacyVillage(farmLocation) ||
        farmLocation.address.trim();

      const booking = await Booking.create({
        bookingId: `BK${Date.now()}${Math.floor(Math.random() * 1000)}`,
        customerId: req.user._id,
        idempotencyKey,
        farmer: req.user.name,
        farmerId: req.user._id.toString(),
        service: activeService.name,
        quantity: bookingQuantity,
        quantityUnit: bookingPriceUnit,
        pricePerUnit: bookingPricePerUnit,
        priceUnit: hasApprovedPricing ? bookingPriceUnit : null,
        totalAmount: bookingTotalAmount,
        currency: "INR",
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

      console.log(
        "[BOOKING EMAIL] Attempting:",
        booking.bookingId
      );

      console.log(
        "[BOOKING EMAIL] Recipient available:",
        Boolean(req.user.email)
      );

      try {
        const emailResult =
          await sendBookingConfirmationEmail(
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

      const customerRequest =
        booking.customerRequests.id(requestId);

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

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          success: false,
          message: "No valid booking details provided."
        });
      }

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
            message: `${field} must be a non-empty string.`
          });
        }

        if (updates[field] !== undefined) {
          updates[field] = updates[field].trim();
        }
      }

      for (const field of ["crop", "assignedUnit"]) {
        if (
          updates[field] !== undefined &&
          typeof updates[field] !== "string"
        ) {
          return res.status(400).json({
            success: false,
            message: `${field} must be a string.`
          });
        }
      }

      if (
        updates.quantity !== undefined &&
        !isValidQuantity(updates.quantity)
      ) {
        return res.status(400).json({
          success: false,
          message: "Quantity must be greater than zero."
        });
      }

      if (updates.quantity !== undefined) {
        updates.quantity = Number(updates.quantity);
      }

      if (
        updates.quantityUnit !== undefined &&
        !ALLOWED_QUANTITY_UNITS.includes(updates.quantityUnit)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid quantity unit."
        });
      }

      if (
        updates.status !== undefined &&
        !ALLOWED_BOOKING_STATUSES.includes(updates.status)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid booking status."
        });
      }

      if (updates.farmerId !== undefined) {
        if (
          typeof updates.farmerId !== "string" ||
          !updates.farmerId.trim() ||
          !mongoose.isValidObjectId(updates.farmerId.trim())
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid farmer ID."
          });
        }

        updates.farmerId = updates.farmerId.trim();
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

      if (changingProcessingData) {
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

      // -------------------------------------
      // -------------------------------------
      // VALIDATE SERVICE / QUANTITY UNIT
      // -------------------------------------

      const serviceChanged =
        updates.service !== undefined &&
        updates.service !== existingBooking.service;

      const quantityUnitChanged =
        updates.quantityUnit !== undefined;

      if (serviceChanged || quantityUnitChanged) {
        const selectedServiceName =
          updates.service !== undefined
            ? updates.service
            : existingBooking.service;

        const selectedService = await Service.findOne({
          name: selectedServiceName
        });

        if (!selectedService) {
          return res.status(400).json({
            success: false,
            message: "Selected service was not found."
          });
        }

        if (serviceChanged && selectedService.status !== "Active") {
          return res.status(400).json({
            success: false,
            message: "Only active services can be assigned to bookings."
          });
        }

        const configuredUnit = selectedService.unit || "kg";

        if (
          quantityUnitChanged &&
          updates.quantityUnit !== configuredUnit
        ) {
          return res.status(400).json({
            success: false,
            message: `Selected service uses ${configuredUnit} as its quantity unit.`
          });
        }

        if (serviceChanged) {
          updates.service = selectedService.name;

          if (updates.quantityUnit === undefined) {
            updates.quantityUnit = configuredUnit;
          }
        }
      }
      // VALIDATE FARMER / CUSTOMER REFERENCE
      // -------------------------------------

      const isCustomerBooking = Boolean(
        existingBooking.customerId
      );

      if (isCustomerBooking) {
        const expectedCustomerId =
          existingBooking.customerId.toString();

        if (
          updates.farmerId !== undefined &&
          updates.farmerId !== expectedCustomerId
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Customer booking farmer reference cannot be changed."
          });
        }

        if (
          updates.farmer !== undefined &&
          updates.farmer.trim().toLowerCase() !==
            String(existingBooking.farmer || "")
              .trim()
              .toLowerCase()
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Customer booking farmer name cannot be changed."
          });
        }
      } else if (
        updates.farmer !== undefined ||
        updates.farmerId !== undefined
      ) {
        const targetFarmerId =
          updates.farmerId !== undefined
            ? updates.farmerId
            : existingBooking.farmerId;

        if (!mongoose.isValidObjectId(targetFarmerId)) {
          return res.status(400).json({
            success: false,
            message: "Invalid farmer ID."
          });
        }

        const farmerRecord = await Farmer.findById(
          targetFarmerId
        ).select("_id name");

        if (!farmerRecord) {
          return res.status(404).json({
            success: false,
            message: "Farmer profile not found."
          });
        }

        if (
          updates.farmer !== undefined &&
          updates.farmer.trim().toLowerCase() !==
            String(farmerRecord.name || "")
              .trim()
              .toLowerCase()
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Farmer name does not match the selected farmer profile."
          });
        }

        if (
          updates.farmerId !== undefined &&
          updates.farmer === undefined
        ) {
          updates.farmer = farmerRecord.name;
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

      const linkedProcessingJob = await ProcessingJob.exists({
        booking: req.params.id
      });

      if (linkedProcessingJob) {
        return res.status(409).json({
          success: false,
          message:
            "This booking cannot be deleted because it has linked processing jobs."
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
        message: "Booking deleted successfully"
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