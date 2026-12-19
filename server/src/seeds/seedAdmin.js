import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { createOrProvisionPrivilegedUser } from '../admin/services/adminAuth.service.js';

export const runSeedAdmin = async () => {
  const email = process.env.ADMIN_EMAIL || env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD || env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || env.ADMIN_NAME || 'Store Administrator';
  const role = process.env.ADMIN_ROLE || 'admin';

  if (!email || !password) {
    throw new Error(
      'Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables before running seed:admin.'
    );
  }

  const connected = await connectDatabase();
  if (!connected) {
    throw new Error('Cannot seed admin user because MONGODB_URI is not configured or reachable.');
  }

  try {
    const user = await createOrProvisionPrivilegedUser({ name, email, password, role });
    logger.info('Privileged admin-panel account seeded.', {
      email: user.email,
      role: user.role,
    });
    return user;
  } finally {
    await disconnectDatabase();
  }
};

const isDirectExecution =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isDirectExecution) {
  runSeedAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error('Admin seed failed.', { error: err.message });
      process.exit(1);
    });
}
