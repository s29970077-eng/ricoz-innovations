
const Invoice = require("./models/Invoice");
const User = require("./models/User");
const Booking = require("./models/Booking");

function getId(value) {
  if (!value) return null;
  return value._id || value;
}

function getInvoiceStatus(paymentStatus) {
  const statusMap = {
    Completed: "Paid",
    Pending: "Pending",
    Failed: "Failed",
    Refunded: "Refunded"
  };

  return statusMap[paymentStatus] || null;
}

/**
 * Synchronizes an invoice with a payment.
 *
 * A new invoice is created only when the payment is Completed.
 * Later status changes update the existing invoice.
 * A unique payment reference prevents duplicate invoices.
 */
async function syncInvoiceForPayment(payment, suppliedBooking = null) {
  try {
    if (!payment || !payment._id) {
      return {
        success: false,
        message: "A valid payment record is required."
      };
    }

    const invoiceStatus = getInvoiceStatus(payment.status);

    if (!invoiceStatus) {
      return {
        success: true,
        skipped: true,
        message: "This payment status does not require an invoice update."
      };
    }

    const existingInvoice = await Invoice.findOne({
      payment: payment._id
    });

    // Do not create invoices for payments that have not completed.
    if (!existingInvoice && payment.status !== "Completed") {
      return {
        success: true,
        skipped: true,
        message: "An invoice will be created when payment is completed."
      };
    }

    const bookingId = getId(payment.booking);
    let booking = suppliedBooking;

    if (
      bookingId &&
      (!booking || String(booking._id) !== String(bookingId))
    ) {
      booking = await Booking.findById(bookingId);
    }

    const customerId =
      getId(payment.customer) ||
      getId(booking?.customerId) ||
      getId(existingInvoice?.customer);

    if (!customerId) {
      return {
        success: false,
        message: "The payment is not linked to a customer account."
      };
    }

    const customer = await User.findById(customerId).select("name email");

    if (!customer) {
      return {
        success: false,
        message: "The customer linked to this payment was not found."
      };
    }

    const paymentId = String(payment._id).toUpperCase();

    const invoiceNumber =
      existingInvoice?.invoiceNumber || `HI-INV-${paymentId}`;

    const invoiceData = {
      invoiceNumber,
      customer: customer._id,
      payment: payment._id,
      booking: booking?._id || bookingId || null,
      bookingId: booking?.bookingId || "",
      service: booking?.service || "",
      customerName: customer.name || "",
      customerEmail: customer.email || "",
      amount: Number(payment.amount),
      currency: String(payment.currency || "INR").toUpperCase(),
      paymentMethod: payment.paymentMethod || "Other",
      status: invoiceStatus,
      reference: payment.transactionId || ""
    };

    const update = {
      $set: invoiceData,
      $setOnInsert: {
        issueDate: payment.paymentDate || new Date()
      }
    };

    const invoice = await Invoice.findOneAndUpdate(
      { payment: payment._id },
      update,
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    return {
      success: true,
      created: !existingInvoice,
      invoice
    };
  } catch (error) {
    console.error("Invoice synchronization error:", error);

    return {
      success: false,
      message: "The payment was saved, but its invoice could not be synchronized."
    };
  }
}

module.exports = {
  syncInvoiceForPayment
};
