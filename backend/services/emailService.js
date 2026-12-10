import nodemailer from "nodemailer";

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  cachedTransporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  return cachedTransporter;
}

export async function sendEmailNotification({ to, subject, text, html }) {
  if (!to || process.env.NODE_ENV === "test") {
    return { sent: false, reason: "skipped" };
  }

  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, reason: "smtp_not_configured" };
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error("Email delivery failed:", err.message);
    return { sent: false, reason: err.message };
  }
}

export async function notifyApplicationSubmitted({ applicantEmail, applicantName, jobTitle, companyName }) {
  return sendEmailNotification({
    to: applicantEmail,
    subject: `Application Received: ${jobTitle} at ${companyName}`,
    text: `Hi ${applicantName},\n\nYour application for ${jobTitle} at ${companyName} has been received. You can track your application status anytime from your dashboard.\n\nBest regards,\nJob Portal`,
  });
}

export async function notifyApplicationStatusChanged({
  applicantEmail,
  applicantName,
  jobTitle,
  companyName,
  status,
  note,
}) {
  const formattedStatus = status.replace(/_/g, " ");
  return sendEmailNotification({
    to: applicantEmail,
    subject: `Application Update (${formattedStatus}): ${jobTitle}`,
    text: `Hi ${applicantName},\n\nYour application status for ${jobTitle} at ${companyName} has been updated to: ${formattedStatus}.${note ? `\n\nRecruiter note: ${note}` : ""}\n\nBest regards,\nJob Portal`,
  });
}

export async function notifyRecruiterVerification({
  recruiterEmail,
  recruiterName,
  status,
  note,
}) {
  return sendEmailNotification({
    to: recruiterEmail,
    subject: `Recruiter Account Verification ${status === "approved" ? "Approved" : "Update"}`,
    text: `Hi ${recruiterName},\n\nYour recruiter account verification status is now: ${status}.${note ? `\n\nReviewer note: ${note}` : ""}\n\nBest regards,\nJob Portal`,
  });
}

export async function notifyPasswordReset({ email, name, resetUrl }) {
  return sendEmailNotification({
    to: email,
    subject: "Reset your TalentBridge password",
    text: `Hi ${name},\n\nWe received a request to reset your password. Open the link below within 15 minutes to set a new password:\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.\n\nBest regards,\nTalentBridge`,
  });
}
