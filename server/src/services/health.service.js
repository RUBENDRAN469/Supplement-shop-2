import { getDatabaseStatus } from '../config/db.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { isRazorpayConfigured } from '../config/razorpay.js';
import { isMailerConfigured } from '../config/mailer.js';
import { env } from '../config/env.js';

export const getHealthStatus = () => {
  return {
    status: 'ok',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    services: {
      database: getDatabaseStatus(),
      cloudinary: isCloudinaryConfigured() ? 'configured' : 'not_configured',
      razorpay: isRazorpayConfigured() ? 'configured' : 'not_configured',
      mailer: isMailerConfigured() ? 'configured' : 'not_configured',
    },
  };
};
