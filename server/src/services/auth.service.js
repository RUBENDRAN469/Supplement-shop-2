import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  clearAuthCookies,
  generateOpaqueToken,
  hashToken,
  sanitizeUser,
  setAuthCookies,
  verifyRefreshToken,
} from '../utils/tokenUtils.js';
import { devStore, newDevId } from './devMemoryStore.js';
import {
  isMailerConfigured,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from './email.service.js';
import {
  getUserCart,
  getUserWishlist,
  mergeGuestCartWithUserCart,
  mergeGuestWishlistWithUserWishlist,
} from './cart.service.js';

const BCRYPT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKxGhu6U3d9uL2I7wD7n8y2lJQeV4uD5zO3fG';
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

const isDbReady = () => mongoose.connection.readyState === 1;

const ensureDbOrDev = () => {
  if (!isDbReady() && env.NODE_ENV === 'production') {
    throw new ApiError(503, 'Database unavailable.');
  }
};

const syncGuestStateAfterAuth = async (userId, guestCart = [], guestWishlist = []) => {
  const [cart, wishlist] = await Promise.all([
    mergeGuestCartWithUserCart(userId, guestCart),
    mergeGuestWishlistWithUserWishlist(userId, guestWishlist),
  ]);

  const syncNotices = [];
  if (cart?.issues?.length > 0) {
    for (const issue of cart.issues) {
      syncNotices.push(issue.message);
    }
  }
  if (wishlist?.unavailableCount > 0) {
    syncNotices.push(
      `${wishlist.unavailableCount} saved wishlist item(s) are no longer available and were omitted.`
    );
  }

  return { cart, wishlist, syncNotices };
};

export const registerCustomer = async (
  { name, email, phone = '', password, guestCart = [], guestWishlist = [] },
  res
) => {
  ensureDbOrDev();
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const rawVerifyToken = generateOpaqueToken(32);
  const verifyHash = hashToken(rawVerifyToken);
  const verifyExpires = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

  let createdUser;

  if (!isDbReady()) {
    if (devStore.emailIndex.has(normalizedEmail)) {
      throw new ApiError(409, 'An account with this email address already exists.');
    }
    const id = newDevId();
    createdUser = {
      _id: id,
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      passwordHash,
      role: 'customer',
      isEmailVerified: false,
      emailVerificationTokenHash: verifyHash,
      emailVerificationExpiresAt: verifyExpires,
      refreshTokenHash: '',
      createdAt: new Date(),
      lastLoginAt: new Date(),
    };
    devStore.users.set(id, createdUser);
    devStore.emailIndex.set(normalizedEmail, id);
  } else {
    const existing = await User.findOne({ email: normalizedEmail }).select('_id').lean();
    if (existing) {
      throw new ApiError(409, 'An account with this email address already exists.');
    }
    createdUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      passwordHash,
      isEmailVerified: false,
      emailVerificationTokenHash: verifyHash,
      emailVerificationExpiresAt: verifyExpires,
      lastLoginAt: new Date(),
    });
  }

  const userId = String(createdUser._id);
  const { refreshToken } = setAuthCookies(res, userId);
  const refreshHash = hashToken(refreshToken);

  if (!isDbReady()) {
    createdUser.refreshTokenHash = refreshHash;
  } else {
    await User.updateOne({ _id: userId }, { $set: { refreshTokenHash: refreshHash } });
  }

  const mailResult = await sendVerificationEmail({
    email: createdUser.email,
    name: createdUser.name,
    token: rawVerifyToken,
  });

  const { cart, wishlist, syncNotices } = await syncGuestStateAfterAuth(
    userId,
    guestCart,
    guestWishlist
  );

  return {
    user: sanitizeUser(createdUser),
    cart,
    wishlist,
    syncNotices,
    emailServiceConfigured: isMailerConfigured(),
    verificationEmailSent: Boolean(mailResult.sent),
  };
};

export const loginCustomer = async (
  { email, password, guestCart = [], guestWishlist = [] },
  res
) => {
  ensureDbOrDev();
  const normalizedEmail = email.trim().toLowerCase();

  let userRecord = null;
  if (!isDbReady()) {
    const id = devStore.emailIndex.get(normalizedEmail);
    userRecord = id ? devStore.users.get(id) : null;
  } else {
    userRecord = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  }

  if (!userRecord) {
    // Perform dummy bcrypt compare to maintain uniform response timing
    await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (userRecord.isBlocked) {
    throw new ApiError(403, 'Your account has been suspended. Please contact support.');
  }

  const matches = await bcrypt.compare(password, userRecord.passwordHash);
  if (!matches) {
    throw new ApiError(401, 'Invalid email or password.');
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

  const { cart, wishlist, syncNotices } = await syncGuestStateAfterAuth(
    userId,
    guestCart,
    guestWishlist
  );

  return {
    user: sanitizeUser(userRecord),
    cart,
    wishlist,
    syncNotices,
  };
};

export const refreshCustomerSession = async (rawRefreshToken, res) => {
  ensureDbOrDev();
  if (!rawRefreshToken) {
    throw new ApiError(401, 'Refresh token missing.');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch {
    clearAuthCookies(res);
    throw new ApiError(401, 'Session expired. Please sign in again.');
  }

  if (decoded?.type !== 'refresh' || !decoded?.sub) {
    clearAuthCookies(res);
    throw new ApiError(401, 'Invalid refresh token.');
  }

  const incomingHash = hashToken(rawRefreshToken);
  const userId = String(decoded.sub);

  let userRecord = null;
  if (!isDbReady()) {
    userRecord = devStore.users.get(userId);
  } else {
    userRecord = await User.findById(userId).select('+refreshTokenHash');
  }

  if (!userRecord || !userRecord.refreshTokenHash || userRecord.refreshTokenHash !== incomingHash) {
    clearAuthCookies(res);
    throw new ApiError(401, 'Refresh session revoked or invalid.');
  }

  const { refreshToken } = setAuthCookies(res, userId);
  const nextRefreshHash = hashToken(refreshToken);

  if (!isDbReady()) {
    userRecord.refreshTokenHash = nextRefreshHash;
  } else {
    await User.updateOne({ _id: userId }, { $set: { refreshTokenHash: nextRefreshHash } });
  }

  return { user: sanitizeUser(userRecord) };
};

export const logoutCustomer = async (userId, res) => {
  if (userId) {
    if (!isDbReady()) {
      const memUser = devStore.users.get(String(userId));
      if (memUser) memUser.refreshTokenHash = '';
    } else {
      await User.updateOne({ _id: userId }, { $set: { refreshTokenHash: '' } });
    }
  }
  clearAuthCookies(res);
};

export const getAuthenticatedSessionState = async (user) => {
  ensureDbOrDev();
  const [cart, wishlist] = await Promise.all([
    getUserCart(user.id),
    getUserWishlist(user.id),
  ]);
  return { user, cart, wishlist };
};

export const verifyCustomerEmail = async (rawToken) => {
  ensureDbOrDev();
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  if (!isDbReady()) {
    let matched = null;
    for (const u of devStore.users.values()) {
      if (
        u.emailVerificationTokenHash === tokenHash &&
        u.emailVerificationExpiresAt &&
        u.emailVerificationExpiresAt > now
      ) {
        matched = u;
        break;
      }
    }
    if (!matched) {
      throw new ApiError(400, 'Verification link is invalid or has expired.');
    }
    matched.isEmailVerified = true;
    matched.emailVerificationTokenHash = '';
    matched.emailVerificationExpiresAt = null;
    return sanitizeUser(matched);
  }

  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: now },
  }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');

  if (!user) {
    throw new ApiError(400, 'Verification link is invalid or has expired.');
  }

  user.isEmailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();

  return sanitizeUser(user);
};

export const resendCustomerVerification = async (userId) => {
  ensureDbOrDev();
  let userRecord = null;
  if (!isDbReady()) {
    userRecord = devStore.users.get(String(userId));
  } else {
    userRecord = await User.findById(userId);
  }

  if (!userRecord) {
    throw new ApiError(404, 'Account not found.');
  }
  if (userRecord.isEmailVerified) {
    return {
      alreadyVerified: true,
      emailServiceConfigured: isMailerConfigured(),
      verificationEmailSent: false,
    };
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

  if (!isDbReady()) {
    userRecord.emailVerificationTokenHash = tokenHash;
    userRecord.emailVerificationExpiresAt = expiresAt;
  } else {
    await User.updateOne(
      { _id: userId },
      { $set: { emailVerificationTokenHash: tokenHash, emailVerificationExpiresAt: expiresAt } }
    );
  }

  const mailResult = await sendVerificationEmail({
    email: userRecord.email,
    name: userRecord.name,
    token: rawToken,
  });

  return {
    alreadyVerified: false,
    emailServiceConfigured: isMailerConfigured(),
    verificationEmailSent: Boolean(mailResult.sent),
  };
};

export const requestCustomerPasswordReset = async (email) => {
  ensureDbOrDev();
  const normalizedEmail = email.trim().toLowerCase();
  const smtpConfigured = isMailerConfigured();

  let userRecord = null;
  if (!isDbReady()) {
    const id = devStore.emailIndex.get(normalizedEmail);
    userRecord = id ? devStore.users.get(id) : null;
  } else {
    userRecord = await User.findOne({ email: normalizedEmail });
  }

  if (!userRecord) {
    // Do not expose account non-existence
    return {
      emailServiceConfigured: smtpConfigured,
      emailDispatched: false,
    };
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  if (!isDbReady()) {
    userRecord.passwordResetTokenHash = tokenHash;
    userRecord.passwordResetExpiresAt = expiresAt;
  } else {
    await User.updateOne(
      { _id: userRecord._id },
      { $set: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: expiresAt } }
    );
  }

  const mailResult = await sendPasswordResetEmail({
    email: userRecord.email,
    name: userRecord.name,
    token: rawToken,
  });

  return {
    emailServiceConfigured: smtpConfigured,
    emailDispatched: Boolean(mailResult.sent),
  };
};

export const resetCustomerPassword = async ({ token, newPassword }, res) => {
  ensureDbOrDev();
  const tokenHash = hashToken(token);
  const now = new Date();
  const nextPasswordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

  if (!isDbReady()) {
    let matched = null;
    for (const u of devStore.users.values()) {
      if (
        u.passwordResetTokenHash === tokenHash &&
        u.passwordResetExpiresAt &&
        u.passwordResetExpiresAt > now
      ) {
        matched = u;
        break;
      }
    }
    if (!matched) {
      throw new ApiError(400, 'Password reset link or token is invalid or has expired.');
    }
    matched.passwordHash = nextPasswordHash;
    matched.passwordResetTokenHash = '';
    matched.passwordResetExpiresAt = null;
    matched.refreshTokenHash = '';
    clearAuthCookies(res);
    return { reset: true };
  }

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: now },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt +refreshTokenHash');

  if (!user) {
    throw new ApiError(400, 'Password reset link or token is invalid or has expired.');
  }

  user.passwordHash = nextPasswordHash;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.refreshTokenHash = undefined;
  await user.save();

  clearAuthCookies(res);
  return { reset: true };
};
