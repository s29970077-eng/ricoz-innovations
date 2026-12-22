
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

const sendEmailChangeOtp = async (recipient, otp) => {
  const transporter = createTransporter();

  await transporter.sendMail({
    from: `"HarvestIQ" <${process.env.EMAIL_USER}>`,
    to: recipient,
    subject: "HarvestIQ email verification",
    text: `Your HarvestIQ email verification code is ${otp}. It expires in 10 minutes. If you did not request this, please ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto">
        <h2 style="color:#246b45">HarvestIQ Email Verification</h2>
        <p>Use this code to verify your new email address:</p>
        <h1 style="letter-spacing:6px;color:#246b45">${otp}</h1>
        <p>This code expires in 10 minutes.</p>
        <p>If you did not request this change, ignore this email.</p>
      </div>
    `,
  });
};

module.exports = { sendEmailChangeOtp };
