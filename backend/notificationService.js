
const Notification = require("./models/Notification");
const NotificationPreference = require("./models/NotificationPreference");

/**
 * Creates a persistent customer notification.
 *
 * A notification is skipped when the customer has disabled
 * its category in their saved notification preferences.
 *
 * Missing preference records use the default enabled settings.
 *
 * Notification failures never interrupt the main booking
 * or payment operation.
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

    const preferences =
      await NotificationPreference.findOne({
        customerId
      }).lean();

    // If a preference record exists and this category
    // is disabled, do not create the notification.
    // Missing records retain the default enabled behaviour.
    if (
      preferences &&
      preferences[type] === false
    ) {
      return null;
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
