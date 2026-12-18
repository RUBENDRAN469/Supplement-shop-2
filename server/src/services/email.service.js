import { env, getPrimaryClientUrl } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getMailTransporter, isMailerConfigured } from '../config/mailer.js';

export { isMailerConfigured };

const sendEmailSafely = async ({ to, subject, text, html }) => {
  const transporter = getMailTransporter();
  if (!transporter) {
    logger.warn(
      `Email delivery skipped for ${to} (${subject}): SMTP_HOST, SMTP_USER, or SMTP_PASS is not configured.`
    );
    return { sent: false, reason: 'SMTP provider not configured' };
  }

  try {
    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      text,
      html,
    });
    return { sent: true };
  } catch (error) {
    logger.error(`SMTP delivery failure for ${to}: ${error.message}`);
    return { sent: false, reason: 'SMTP delivery error' };
  }
};

export const sendVerificationEmail = async ({ email, name, token }) => {
  const verifyUrl = `${getPrimaryClientUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  return sendEmailSafely({
    to: email,
    subject: 'Verify your email — Aurea Nutrition',
    text: `Hello ${name},\n\nVerify your email address by visiting: ${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<p>Hello ${name},</p><p>Verify your Aurea Nutrition email address using the link below:</p><p><a href="${verifyUrl}">Verify Email Address</a></p><p>This link expires in 24 hours.</p>`,
  });
};

export const sendPasswordResetEmail = async ({ email, name, token }) => {
  const resetUrl = `${getPrimaryClientUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmailSafely({
    to: email,
    subject: 'Password reset request — Aurea Nutrition',
    text: `Hello ${name},\n\nReset your password using this link: ${resetUrl}\n\nThis link expires in 1 hour. If you did not request this, you can safely ignore this message.`,
    html: `<p>Hello ${name},</p><p>Click below to reset your Aurea Nutrition password:</p><p><a href="${resetUrl}">Reset Password</a></p><p>This link expires in 1 hour. If you did not request this, you can ignore this email.</p>`,
  });
};

export const sendOrderConfirmationEmail = async ({ email, name, order }) => {
  const orderUrl = `${getPrimaryClientUrl()}/account/orders/${encodeURIComponent(order.orderNumber)}`;
  const itemLines = (order.items || [])
    .map(
      (i) => `- ${i.productName} (${i.flavour}, ${i.sizeLabel}) x ${i.quantity}: INR ${i.lineSubtotalInr}`
    )
    .join('\n');

  return sendEmailSafely({
    to: email,
    subject: `Order Confirmed #${order.orderNumber} — Aurea Nutrition`,
    text: `Hello ${name},\n\nYour order #${order.orderNumber} has been confirmed.\n\nItems:\n${itemLines}\n\nTotal Paid: INR ${order.pricing.totalAmountInr}\nView order details: ${orderUrl}`,
    html: `<p>Hello ${name},</p><p>Your order <strong>#${order.orderNumber}</strong> is confirmed.</p><p>Total Paid: <strong>INR ${order.pricing.totalAmountInr}</strong></p><p><a href="${orderUrl}">View Order Details</a></p>`,
  });
};
