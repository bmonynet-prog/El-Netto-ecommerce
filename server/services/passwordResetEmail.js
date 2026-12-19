const nodemailer = require("nodemailer");

const isEmailConfigured = () => {
  const port = Number(process.env.SMTP_PORT);
  return Boolean(
    process.env.SMTP_HOST &&
      Number.isInteger(port) &&
      port > 0 &&
      port <= 65535 &&
      process.env.SMTP_FROM,
  );
};

const sendPasswordResetEmail = async (email, resetUrl) => {
  if (!isEmailConfigured()) {
    throw new Error("SMTP_HOST, SMTP_PORT, and SMTP_FROM must be configured");
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    requireTLS:
      process.env.SMTP_SECURE !== "true" &&
      process.env.SMTP_REQUIRE_TLS !== "false",
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASSWORD
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASSWORD,
          }
        : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000,
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: "Reset your El Netto password",
    text: `Use this link within one hour to reset your password:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Use this link within one hour to reset your password:</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
};

module.exports = { isEmailConfigured, sendPasswordResetEmail };
