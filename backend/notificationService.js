
const Notification = require("./models/Notification");

/**
 * Creates a persistent notification for a customer.
 *
 * Notification failures are logged but do not interrupt
 * the main booking or payment operation.
 */
async function createCustomerNotification({
  customerId,
  type,
  title,
  message,
  relatedBooking = null,
  relatedPayment = null
}) {
  try {
    if (!customerId) {
      return null;
    }

    const allowedTypes = [
      "booking",
      "payment",
      "service",
      "account"
    ];

    if (!allowedTypes.includes(type)) {
      throw new Error("Invalid notification type.");
    }

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof message !== "string" ||
      !message.trim()
    ) {
      throw new Error(
        "Notification title and message are required."
      );
    }

    return await Notification.create({
      customerId,
      type,
      title: title.trim().slice(0, 120),
      message: message.trim().slice(0, 1000),
      relatedBooking,
      relatedPayment
    });
  } catch (error) {
    console.error(
      "Customer notification creation error:",
      error.message
    );

    return null;
  }
}

module.exports = {
  createCustomerNotification
};
