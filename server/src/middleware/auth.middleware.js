import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.model.js';
import { devStore } from '../services/devMemoryStore.js';
import { ApiError } from '../utils/ApiError.js';
import { ACCESS_COOKIE_NAME, sanitizeUser, verifyAccessToken } from '../utils/tokenUtils.js';

const isDbReady = () => mongoose.connection.readyState === 1;

export const requireAuth = async (req, _res, next) => {
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME];
    if (!token) {
      return next(new ApiError(401, 'Authentication required. Please sign in.'));
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      return next(new ApiError(401, 'Session expired or invalid. Please sign in again.'));
    }

    if (decoded?.type !== 'access' || !decoded?.sub) {
      return next(new ApiError(401, 'Invalid session token.'));
    }

    if (!isDbReady()) {
      if (env.NODE_ENV === 'production') {
        return next(new ApiError(503, 'Database unavailable.'));
      }
      const memUser = devStore.users.get(String(decoded.sub));
      if (!memUser) {
        return next(new ApiError(401, 'User account not found or session revoked.'));
      }
      req.user = sanitizeUser(memUser);
      return next();
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user) {
      return next(new ApiError(401, 'User account not found or session revoked.'));
    }

    req.user = sanitizeUser(user);
    return next();
  } catch (err) {
    return next(err);
  }
};
