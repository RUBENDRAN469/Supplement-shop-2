import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Address } from '../models/Address.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { hashToken, sanitizeUser, setAuthCookies } from '../utils/tokenUtils.js';
import { devStore, newDevId } from './devMemoryStore.js';

const BCRYPT_ROUNDS = 12;
const isDbReady = () => mongoose.connection.readyState === 1;

const ensureDbOrDev = () => {
  if (!isDbReady() && env.NODE_ENV === 'production') {
    throw new ApiError(503, 'Database unavailable.');
  }
};

export const getCustomerProfile = async (userId) => {
  ensureDbOrDev();
  if (!isDbReady()) {
    const user = devStore.users.get(String(userId));
    if (!user) throw new ApiError(404, 'Customer profile not found.');
    return sanitizeUser(user);
  }
  const user = await User.findById(userId).lean();
  if (!user) throw new ApiError(404, 'Customer profile not found.');
  return sanitizeUser(user);
};

export const updateCustomerProfile = async (userId, { name, phone = '' }) => {
  ensureDbOrDev();
  if (!isDbReady()) {
    const user = devStore.users.get(String(userId));
    if (!user) throw new ApiError(404, 'Customer profile not found.');
    user.name = name.trim();
    user.phone = phone.trim();
    return sanitizeUser(user);
  }

  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: { name: name.trim(), phone: phone.trim() } },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) throw new ApiError(404, 'Customer profile not found.');
  return sanitizeUser(updated);
};

export const changeCustomerPassword = async (
  userId,
  { currentPassword, newPassword },
  res
) => {
  ensureDbOrDev();

  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must differ from your current password.');
  }

  let userRecord = null;
  if (!isDbReady()) {
    userRecord = devStore.users.get(String(userId));
  } else {
    userRecord = await User.findById(userId).select('+passwordHash');
  }

  if (!userRecord) {
    throw new ApiError(404, 'Customer account not found.');
  }

  const validCurrent = await bcrypt.compare(currentPassword, userRecord.passwordHash);
  if (!validCurrent) {
    throw new ApiError(401, 'Current password is incorrect.');
  }

  const nextHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  const { refreshToken } = setAuthCookies(res, String(userId));
  const nextRefreshHash = hashToken(refreshToken);

  if (!isDbReady()) {
    userRecord.passwordHash = nextHash;
    userRecord.refreshTokenHash = nextRefreshHash;
  } else {
    userRecord.passwordHash = nextHash;
    userRecord.refreshTokenHash = nextRefreshHash;
    await userRecord.save();
  }

  return { changed: true };
};

export const listCustomerAddresses = async (userId) => {
  ensureDbOrDev();
  if (!isDbReady()) {
    const list = devStore.addresses.get(String(userId)) || [];
    return [...list].sort(
      (a, b) => Number(b.isDefault) - Number(a.isDefault) || b.createdAt - a.createdAt
    );
  }
  return Address.find({ user: userId }).sort({ isDefault: -1, createdAt: -1 }).lean();
};

export const createCustomerAddress = async (userId, payload) => {
  ensureDbOrDev();

  if (!isDbReady()) {
    const existing = devStore.addresses.get(String(userId)) || [];
    const makeDefault = payload.isDefault || existing.length === 0;
    const nextList = makeDefault
      ? existing.map((a) => ({ ...a, isDefault: false }))
      : [...existing];

    const created = {
      _id: newDevId(),
      user: String(userId),
      label: payload.label || 'Home',
      fullName: payload.fullName.trim(),
      phone: payload.phone.trim(),
      street: payload.street.trim(),
      landmark: (payload.landmark || '').trim(),
      city: payload.city.trim(),
      state: payload.state.trim(),
      pincode: payload.pincode.trim(),
      country: 'India',
      isDefault: makeDefault,
      createdAt: new Date(),
    };

    devStore.addresses.set(String(userId), [...nextList, created]);
    return created;
  }

  const existingCount = await Address.countDocuments({ user: userId });
  const makeDefault = payload.isDefault || existingCount === 0;

  if (makeDefault) {
    await Address.updateMany({ user: userId }, { $set: { isDefault: false } });
  }

  const created = await Address.create({
    user: userId,
    label: payload.label || 'Home',
    fullName: payload.fullName.trim(),
    phone: payload.phone.trim(),
    street: payload.street.trim(),
    landmark: (payload.landmark || '').trim(),
    city: payload.city.trim(),
    state: payload.state.trim(),
    pincode: payload.pincode.trim(),
    country: 'India',
    isDefault: makeDefault,
  });

  return created.toObject();
};

export const updateCustomerAddress = async (userId, addressId, payload) => {
  ensureDbOrDev();

  if (!isDbReady()) {
    const existing = devStore.addresses.get(String(userId)) || [];
    const targetIdx = existing.findIndex((a) => String(a._id) === String(addressId));
    if (targetIdx < 0) {
      throw new ApiError(404, 'Saved address not found for your account.');
    }

    let nextList = [...existing];
    if (payload.isDefault) {
      nextList = nextList.map((a) => ({ ...a, isDefault: false }));
    }
    const updated = {
      ...nextList[targetIdx],
      label: payload.label || nextList[targetIdx].label,
      fullName: payload.fullName.trim(),
      phone: payload.phone.trim(),
      street: payload.street.trim(),
      landmark: (payload.landmark || '').trim(),
      city: payload.city.trim(),
      state: payload.state.trim(),
      pincode: payload.pincode.trim(),
      isDefault: Boolean(payload.isDefault),
      updatedAt: new Date(),
    };
    nextList[targetIdx] = updated;
    devStore.addresses.set(String(userId), nextList);
    return updated;
  }

  const target = await Address.findOne({ _id: addressId, user: userId });
  if (!target) {
    throw new ApiError(404, 'Saved address not found for your account.');
  }

  if (payload.isDefault) {
    await Address.updateMany(
      { user: userId, _id: { $ne: addressId } },
      { $set: { isDefault: false } }
    );
  }

  target.label = payload.label || target.label;
  target.fullName = payload.fullName.trim();
  target.phone = payload.phone.trim();
  target.street = payload.street.trim();
  target.landmark = (payload.landmark || '').trim();
  target.city = payload.city.trim();
  target.state = payload.state.trim();
  target.pincode = payload.pincode.trim();
  target.isDefault = Boolean(payload.isDefault);
  await target.save();

  return target.toObject();
};

export const deleteCustomerAddress = async (userId, addressId) => {
  ensureDbOrDev();

  if (!isDbReady()) {
    const existing = devStore.addresses.get(String(userId)) || [];
    const target = existing.find((a) => String(a._id) === String(addressId));
    if (!target) {
      throw new ApiError(404, 'Saved address not found for your account.');
    }
    const remaining = existing.filter((a) => String(a._id) !== String(addressId));
    if (target.isDefault && remaining.length > 0) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    devStore.addresses.set(String(userId), remaining);
    return { deleted: true };
  }

  const deleted = await Address.findOneAndDelete({ _id: addressId, user: userId }).lean();
  if (!deleted) {
    throw new ApiError(404, 'Saved address not found for your account.');
  }

  if (deleted.isDefault) {
    const fallback = await Address.findOne({ user: userId }).sort({ createdAt: -1 });
    if (fallback) {
      fallback.isDefault = true;
      await fallback.save();
    }
  }

  return { deleted: true };
};
