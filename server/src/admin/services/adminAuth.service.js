import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { User } from '../../models/User.model.js';
import { devStore, newDevId } from '../../services/devMemoryStore.js';
import { ApiError } from '../../utils/ApiError.js';
import { clearAuthCookies, hashToken, sanitizeUser, setAuthCookies } from '../../utils/tokenUtils.js';
import { ADMIN_PANEL_ROLES } from '../../middleware/auth.middleware.js';
import { AdminActivityLog } from '../models/AdminActivityLog.model.js';
import { adminMemoryStore } from './adminMemoryStore.js';

const BCRYPT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKxGhu6U3d9uL2I7wD7n8y2lJQeV4uD5zO3fG';
const isDbReady = () => mongoose.connection.readyState === 1;

const resolveBootstrapAdminConfig = () => {
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    return {
      email: env.ADMIN_EMAIL.trim().toLowerCase(),
      password: env.ADMIN_PASSWORD,
      name: env.ADMIN_NAME || 'Store Administrator',
      role: 'admin',
    };
  }
  return null;
};

export const ensureBootstrapAdmin = async () => {
  const cfg = resolveBootstrapAdminConfig();
  if (!cfg) return null;

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') return null;
    const existingId = devStore.emailIndex.get(cfg.email);
    if (existingId && devStore.users.has(existingId)) {
      const existing = devStore.users.get(existingId);
      existing.role = cfg.role;
      return existing;
    }
    const id = newDevId();
    const record = {
      _id: id,
      name: cfg.name,
      email: cfg.email,
      phone: '',
      passwordHash: await bcrypt.hash(cfg.password, 10),
      role: cfg.role,
      isBlocked: false,
      isEmailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.users.set(id, record);
    devStore.emailIndex.set(cfg.email, id);
    return record;
  }

  const existing = await User.findOne({ email: cfg.email }).select('+passwordHash');
  if (existing) {
    if (existing.role !== 'admin') {
      await User.updateOne({ _id: existing._id }, { $set: { role: 'admin', isEmailVerified: true } });
    }
    return existing;
  }

  const passwordHash = await bcrypt.hash(cfg.password, BCRYPT_ROUNDS);
  return User.create({
    name: cfg.name,
    email: cfg.email,
    passwordHash,
    role: 'admin',
    isEmailVerified: true,
  });
};

export const createOrProvisionPrivilegedUser = async ({ name, email, password, role = 'admin' }) => {
  if (!ADMIN_PANEL_ROLES.includes(role)) {
    throw new ApiError(400, `Invalid admin role '${role}'.`);
  }
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password || String(password).length < 8) {
    throw new ApiError(400, 'Valid email and password (min 8 chars) are required.');
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  if (!isDbReady()) {
    const existingId = devStore.emailIndex.get(normalizedEmail);
    if (existingId && devStore.users.has(existingId)) {
      const existing = devStore.users.get(existingId);
      existing.name = name || existing.name;
      existing.passwordHash = passwordHash;
      existing.role = role;
      existing.isEmailVerified = true;
      existing.isBlocked = false;
      existing.updatedAt = new Date();
      return sanitizeUser(existing);
    }
    const id = newDevId();
    const record = {
      _id: id,
      name: name || 'Aurea Staff',
      email: normalizedEmail,
      phone: '',
      passwordHash,
      role,
      isBlocked: false,
      isEmailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.users.set(id, record);
    devStore.emailIndex.set(normalizedEmail, id);
    return sanitizeUser(record);
  }

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    existing.name = name || existing.name;
    existing.passwordHash = passwordHash;
    existing.role = role;
    existing.isEmailVerified = true;
    existing.isBlocked = false;
    await existing.save();
    return sanitizeUser(existing);
  }

  const created = await User.create({
    name: name || 'Aurea Staff',
    email: normalizedEmail,
    passwordHash,
    role,
    isEmailVerified: true,
  });
  return sanitizeUser(created);
};

export const loginAdmin = async ({ email, password }, res, reqMeta = {}) => {
  await ensureBootstrapAdmin();

  const normalizedEmail = email.trim().toLowerCase();
  let userRecord = null;

  if (!isDbReady()) {
    if (env.NODE_ENV === 'production') {
      throw new ApiError(503, 'Database unavailable.');
    }
    const id = devStore.emailIndex.get(normalizedEmail);
    userRecord = id ? devStore.users.get(id) : null;
  } else {
    userRecord = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  }

  if (!userRecord) {
    await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    throw new ApiError(401, 'Invalid administrator credentials.');
  }

  const matches = await bcrypt.compare(password, userRecord.passwordHash);
  if (!matches) {
    throw new ApiError(401, 'Invalid administrator credentials.');
  }

  if (!ADMIN_PANEL_ROLES.includes(userRecord.role)) {
    throw new ApiError(
      403,
      'Customer accounts are not permitted to access the Aurea Nutrition Admin Console.'
    );
  }

  const userId = String(userRecord._id);
  const { refreshToken } = setAuthCookies(res, userId);
  const refreshHash = hashToken(refreshToken);

  if (!isDbReady()) {
    userRecord.refreshTokenHash = refreshHash;
    userRecord.lastLoginAt = new Date();
  } else {
    await User.updateOne(
      { _id: userId },
      { $set: { refreshTokenHash: refreshHash, lastLoginAt: new Date() } }
    );
  }

  const safeAdmin = sanitizeUser(userRecord);
  await recordAdminActivity({
    admin: safeAdmin,
    action: 'admin_login',
    module: 'auth',
    targetId: safeAdmin.id,
    targetLabel: safeAdmin.email,
    details: 'Administrator signed in to Aurea Nutrition Admin Console',
    ipAddress: reqMeta.ipAddress || '',
  });

  return { admin: safeAdmin };
};

export const logoutAdmin = async (user, res, reqMeta = {}) => {
  if (user?.id) {
    if (!isDbReady()) {
      const memUser = devStore.users.get(String(user.id));
      if (memUser) memUser.refreshTokenHash = null;
    } else {
      await User.updateOne({ _id: user.id }, { $unset: { refreshTokenHash: 1 } });
    }
    await recordAdminActivity({
      admin: user,
      action: 'admin_logout',
      module: 'auth',
      targetId: user.id,
      targetLabel: user.email,
      details: 'Administrator signed out',
      ipAddress: reqMeta.ipAddress || '',
    });
  }
  clearAuthCookies(res);
  return { loggedOut: true };
};

export const recordAdminActivity = async ({
  admin,
  action,
  module,
  targetId = '',
  targetLabel = '',
  details = '',
  ipAddress = '',
}) => {
  if (!admin) return null;
  const entry = {
    adminUserId: String(admin.id || admin._id || ''),
    adminEmail: admin.email || '',
    adminName: admin.name || 'Admin',
    action,
    module,
    targetId: String(targetId || ''),
    targetLabel: String(targetLabel || ''),
    details: String(details || ''),
    ipAddress: String(ipAddress || ''),
    createdAt: new Date(),
  };

  if (!isDbReady()) {
    adminMemoryStore.activityLogs.unshift({ _id: newDevId(), ...entry });
    if (adminMemoryStore.activityLogs.length > 250) {
      adminMemoryStore.activityLogs.length = 250;
    }
    return entry;
  }

  return AdminActivityLog.create(entry);
};
