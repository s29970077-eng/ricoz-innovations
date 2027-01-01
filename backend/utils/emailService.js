
const nodemailer = require("nodemailer");

const createTransporter = () => {
  const { EMAIL_USER, EMAIL_APP_PASSWORD } = process.env;

  if (!EMAIL_USER || !EMAIL_APP_PASSWORD) {
    throw new Error("Email service is not configured.");
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_APP_PASSWORD.replace(/\s/g, ""),
    },
  });
};

const sendEmail = async ({ to, subject, text, html }) => {
  const transporter = createTransporter();

  return transporter.sendMail({
    from: `"HarvestIQ" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html,
  });
};

const sendEmailChangeOtp = async (recipient, otp) => {
  return sendEmail({
    to: recipient,
    subject: "HarvestIQ email verification",
    text: `Your HarvestIQ verification code is ${otp}. It expires in 10 minutes.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto">
        <h2 style="color:#246b45">HarvestIQ Email Verification</h2>
        <p>Your verification code is:</p>
        <h1 style="letter-spacing:6px;color:#246b45">${otp}</h1>
        <p>This code expires in 10 minutes.</p>
        <p>If you did not request this change, ignore this email.</p>
      </div>
    `,
  });
};

const sendPasswordResetEmail = async (recipient, name, token) => {
  const frontendUrl = process.env.FRONTEND_URL;

  if (!frontendUrl) {
    throw new Error("FRONTEND_URL is not configured.");
  }

  const parsedUrl = new URL(frontendUrl);

  if (
    parsedUrl.protocol !== "https:" &&
    !(parsedUrl.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsedUrl.hostname))
  ) {
    throw new Error("FRONTEND_URL must use HTTPS outside local development.");
  }

  const resetUrl = `${parsedUrl.origin}/customer?resetToken=${encodeURIComponent(token)}`;
  const safeName = String(name || "Customer").replace(/[&<>"']/g, "");

  return sendEmail({
    to: recipient,
    subject: "Reset your HarvestIQ password",
    text: `Hello ${safeName},

We received a request to reset your HarvestIQ password.

Open this link to choose a new password:
${resetUrl}

This link expires in 15 minutes and can only be used once. If you did not request this, you can ignore this email.

HarvestIQ Team`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto">
        <h2 style="color:#246b45">Reset your HarvestIQ password</h2>
        <p>Hello ${safeName},</p>
        <p>We received a request to reset your password.</p>
        <p><a href="${resetUrl}" style="display:inline-block;background:#246b45;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px">Reset Password</a></p>
        <p>This link expires in 15 minutes and can only be used once.</p>
        <p>If you did not request this, ignore this email.</p>
        <p>HarvestIQ Team</p>
      </div>
    `
  });
};
const sendCustomerWelcomeEmail = async (recipient, name) => {
  const safeName = String(name || "Customer").replace(/[&<>"']/g, "");

  return sendEmail({
    to: recipient,
    subject: "Welcome to HarvestIQ!",
    text: `Hello ${safeName}, welcome to HarvestIQ! Your customer account has been created successfully.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto">
        <h2 style="color:#246b45">Welcome to HarvestIQ!</h2>
        <p>Hello ${safeName},</p>
        <p>Your customer account has been created successfully.</p>
        <p>You can now explore our services and create bookings.</p>
        <p>Thank you for joining HarvestIQ!</p>
        <p>HarvestIQ Team</p>
      </div>
    `,
  });
};

const sendBookingConfirmationEmail = async (
  recipient,
  customerName,
  booking
) => {
  const safe = (value) =>
    String(value ?? "").replace(/[&<>"']/g, "");

  const details = {
    name: safe(customerName || "Customer"),
    bookingId: safe(booking.bookingId),
    service: safe(booking.service),
    quantity: safe(booking.quantity),
    unit: safe(booking.quantityUnit || "kg"),
    village: safe(booking.village),
    date: safe(booking.date),
    status: safe(booking.status || "Pending"),
  };

  return sendEmail({
    to: recipient,
    subject: `HarvestIQ booking confirmation - ${details.bookingId}`,
    text: `Hello ${details.name},

Your HarvestIQ booking has been created successfully.

Booking ID: ${details.bookingId}
Service: ${details.service}
Quantity: ${details.quantity} ${details.unit}
Village: ${details.village}
Requested date: ${details.date}
Status: ${details.status}

Thank you for choosing HarvestIQ!
HarvestIQ Team`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:550px;margin:auto">
        <h2 style="color:#246b45">Booking Confirmed!</h2>
        <p>Hello ${details.name},</p>
        <p>Your HarvestIQ booking has been created successfully.</p>
        <table style="border-collapse:collapse;width:100%">
          <tr><td>Booking ID</td><td>${details.bookingId}</td></tr>
          <tr><td>Service</td><td>${details.service}</td></tr>
          <tr><td>Quantity</td><td>${details.quantity} ${details.unit}</td></tr>
          <tr><td>Village</td><td>${details.village}</td></tr>
          <tr><td>Requested date</td><td>${details.date}</td></tr>
          <tr><td>Status</td><td>${details.status}</td></tr>
        </table>
        <p>Thank you for choosing HarvestIQ!</p>
        <p>HarvestIQ Team</p>
      </div>
    `,
  });
};

module.exports = {
  sendEmailChangeOtp,
  sendPasswordResetEmail,
  sendCustomerWelcomeEmail,
  sendBookingConfirmationEmail,
};
