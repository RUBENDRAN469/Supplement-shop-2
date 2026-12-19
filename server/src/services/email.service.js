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

export const sendCustomerSupportEmail = async ({
  to,
  customerName,
  ticketId,
  subject,
  message,
  relatedOrderNumber = '',
}) => {
  const safeSubject = subject || `Support Update (${ticketId}) — Aurea Nutrition`;
  const orderLine = relatedOrderNumber ? `Related Order: ${relatedOrderNumber}\n` : '';
  return sendEmailSafely({
    to,
    subject: safeSubject,
    text: `Hi ${customerName || 'Customer'},\n\nTicket: ${ticketId}\n${orderLine}\n${message}\n\nRegards,\nAurea Nutrition Support`,
    html: `<div style="font-family:Inter,Arial,sans-serif;color:#171717;line-height:1.5">
      <p>Hi <strong>${customerName || 'Customer'}</strong>,</p>
      <p style="font-size:13px;color:#555555">Ticket ID: <strong>${ticketId}</strong>${relatedOrderNumber ? ` &middot; Order: <strong>${relatedOrderNumber}</strong>` : ''}</p>
      <div style="background:#F5F5F5;border-left:4px solid #EAB308;padding:12px 16px;border-radius:6px;margin:16px 0;white-space:pre-line">${message}</div>
      <p style="font-size:13px;color:#555555">Regards,<br/>Aurea Nutrition Support</p>
    </div>`,
  });
};
