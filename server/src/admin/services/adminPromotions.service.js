import mongoose from 'mongoose';
import { Order } from '../../models/Order.model.js';
import { devStore, newDevId } from '../../services/devMemoryStore.js';
import { ApiError } from '../../utils/ApiError.js';
import { Coupon } from '../models/Coupon.model.js';
import { Promotion } from '../models/Promotion.model.js';
import { adminMemoryStore } from './adminMemoryStore.js';

const isDbReady = () => mongoose.connection.readyState === 1;

const resolveEffectiveStatus = (doc) => {
  if (!doc) return 'inactive';
  if (doc.status === 'expired') return 'expired';
  if (doc.expiresAt && new Date(doc.expiresAt).getTime() < Date.now()) return 'expired';
  if (doc.status === 'inactive' || doc.isActive === false) return 'inactive';
  return 'active';
};

const normalizeDateOrNull = (val) => {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) throw new ApiError(400, 'Invalid date value provided.');
  return d;
};

export const listAdminCouponsPaginated = async ({
  search = '',
  status = 'all',
  discountType = 'all',
  page = 1,
  limit = 20,
} = {}) => {
  const q = String(search || '').trim().toLowerCase();
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));

  let all = [];
  if (!isDbReady()) {
    all = Array.from(adminMemoryStore.coupons.values());
  } else {
    all = await Coupon.find({}).sort({ createdAt: -1 }).lean();
  }

  let items = all.map((c) => ({
    ...c,
    effectiveStatus: resolveEffectiveStatus(c),
  }));

  if (q) {
    items = items.filter(
      (c) =>
        String(c.code || '').toLowerCase().includes(q) ||
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.description || '').toLowerCase().includes(q)
    );
  }
  if (status && status !== 'all') {
    items = items.filter((c) => c.effectiveStatus === status);
  }
  if (discountType && discountType !== 'all') {
    items = items.filter((c) => c.discountType === discountType);
  }

  items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(pageNum, totalPages);

  return {
    items: items.slice((safePage - 1) * pageSize, safePage * pageSize),
    meta: { total, page: safePage, limit: pageSize, totalPages },
  };
};

export const saveAdminCoupon = async (payload, existingId = null) => {
  const code = String(payload.code).trim().toUpperCase();
  const startsAt = normalizeDateOrNull(payload.startsAt);
  const expiresAt = normalizeDateOrNull(payload.expiresAt);
  if (startsAt && expiresAt && startsAt.getTime() >= expiresAt.getTime()) {
    throw new ApiError(400, 'Expiry date must be after start date.');
  }

  const isSingleUse = Boolean(payload.isSingleUse);
  const perCustomerLimit = isSingleUse ? 1 : Number(payload.perCustomerLimit || 0);
  const status = payload.status || (payload.isActive === false ? 'inactive' : 'active');
  const isActive = status === 'active';

  const cleanDoc = {
    code,
    name: String(payload.name || '').trim(),
    description: String(payload.description || '').trim(),
    discountType: payload.discountType,
    discountValue: payload.discountType === 'free_shipping' ? 0 : Number(payload.discountValue || 0),
    minOrderInr: Number(payload.minOrderInr || 0),
    maxDiscountInr: Number(payload.maxDiscountInr || 0),
    startsAt,
    expiresAt,
    usageLimit: Number(payload.usageLimit || 0),
    perCustomerLimit,
    isSingleUse,
    firstOrderOnly: Boolean(payload.firstOrderOnly),
    eligibleProductSlugs: (payload.eligibleProductSlugs || []).map((s) => s.trim()).filter(Boolean),
    eligibleCategorySlugs: (payload.eligibleCategorySlugs || []).map((s) => s.trim()).filter(Boolean),
    eligibleBrandSlugs: (payload.eligibleBrandSlugs || []).map((s) => s.trim()).filter(Boolean),
    eligibleCustomerEmails: (payload.eligibleCustomerEmails || [])
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    status,
    isActive,
  };

  if (!isDbReady()) {
    const existing = existingId
      ? Array.from(adminMemoryStore.coupons.values()).find((c) => String(c._id) === String(existingId))
      : null;
    if (existingId && !existing) throw new ApiError(404, 'Coupon not found.');
    if (!existingId && adminMemoryStore.coupons.has(code)) {
      throw new ApiError(409, `Coupon code '${code}' already exists.`);
    }
    if (existing && existing.code !== code && adminMemoryStore.coupons.has(code)) {
      throw new ApiError(409, `Coupon code '${code}' already exists.`);
    }

    if (existing) {
      adminMemoryStore.coupons.delete(existing.code);
      const updated = { ...existing, ...cleanDoc, updatedAt: new Date() };
      adminMemoryStore.coupons.set(code, updated);
      return { ...updated, effectiveStatus: resolveEffectiveStatus(updated) };
    }

    const created = {
      _id: newDevId(),
      ...cleanDoc,
      usedCount: 0,
      totalDiscountGivenInr: 0,
      redemptions: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    adminMemoryStore.coupons.set(code, created);
    return { ...created, effectiveStatus: resolveEffectiveStatus(created) };
  }

  if (!existingId) {
    const dup = await Coupon.findOne({ code }).lean();
    if (dup) throw new ApiError(409, `Coupon code '${code}' already exists.`);
    const created = (await Coupon.create(cleanDoc)).toObject();
    return { ...created, effectiveStatus: resolveEffectiveStatus(created) };
  }

  const updated = await Coupon.findByIdAndUpdate(
    existingId,
    { $set: cleanDoc },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'Coupon not found.');
  return { ...updated, effectiveStatus: resolveEffectiveStatus(updated) };
};

export const setAdminCouponStatus = async (couponId, status) => {
  const isActive = status === 'active';
  if (!isDbReady()) {
    const target = Array.from(adminMemoryStore.coupons.values()).find(
      (c) => String(c._id) === String(couponId)
    );
    if (!target) throw new ApiError(404, 'Coupon not found.');
    target.status = status;
    target.isActive = isActive;
    target.updatedAt = new Date();
    return { ...target, effectiveStatus: resolveEffectiveStatus(target) };
  }
  const updated = await Coupon.findByIdAndUpdate(
    couponId,
    { $set: { status, isActive } },
    { new: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'Coupon not found.');
  return { ...updated, effectiveStatus: resolveEffectiveStatus(updated) };
};

export const deleteAdminCouponById = async (couponId) => {
  if (!isDbReady()) {
    const target = Array.from(adminMemoryStore.coupons.values()).find(
      (c) => String(c._id) === String(couponId)
    );
    if (!target) throw new ApiError(404, 'Coupon not found.');
    adminMemoryStore.coupons.delete(target.code);
    return { deleted: true };
  }
  const removed = await Coupon.findByIdAndDelete(couponId).lean();
  if (!removed) throw new ApiError(404, 'Coupon not found.');
  return { deleted: true };
};

const hasPreviousNonCancelledOrder = async (userId) => {
  if (!userId) return false;
  if (!isDbReady()) {
    return Array.from(devStore.orders.values()).some(
      (o) => String(o.user) === String(userId) && o.orderStatus !== 'cancelled'
    );
  }
  return Boolean(await Order.exists({ user: userId, orderStatus: { $ne: 'cancelled' } }));
};

export const validateAndCalculateCoupon = async ({
  code,
  userId = null,
  userEmail = '',
  cartItems = [],
  subtotalInr = 0,
  shippingChargeInr = 0,
}) => {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) throw new ApiError(400, 'Coupon code is required.');

  const coupon = !isDbReady()
    ? adminMemoryStore.coupons.get(normalized)
    : await Coupon.findOne({ code: normalized }).lean();

  if (!coupon || !coupon.isActive || coupon.status === 'inactive') {
    throw new ApiError(404, `Coupon '${normalized}' is invalid or inactive.`);
  }
  if (coupon.status === 'expired' || (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now())) {
    throw new ApiError(400, `Coupon '${normalized}' has expired.`);
  }
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > Date.now()) {
    throw new ApiError(400, `Coupon '${normalized}' is not active yet.`);
  }
  if (coupon.usageLimit > 0 && Number(coupon.usedCount || 0) >= Number(coupon.usageLimit)) {
    throw new ApiError(400, `Coupon '${normalized}' has reached its total usage limit.`);
  }

  const cleanEmail = String(userEmail || '').trim().toLowerCase();
  if (coupon.eligibleCustomerEmails?.length > 0) {
    if (!cleanEmail || !coupon.eligibleCustomerEmails.includes(cleanEmail)) {
      throw new ApiError(403, `Coupon '${normalized}' is not eligible for your account.`);
    }
  }

  const perUserCap = coupon.isSingleUse ? 1 : Number(coupon.perCustomerLimit || 0);
  if (perUserCap > 0 && userId) {
    const userRedemptions = (coupon.redemptions || []).filter(
      (r) => String(r.userId) === String(userId)
    ).length;
    if (userRedemptions >= perUserCap) {
      throw new ApiError(
        400,
        perUserCap === 1
          ? `Coupon '${normalized}' is single-use and has already been redeemed on your account.`
          : `You have reached the per-customer usage limit (${perUserCap}) for '${normalized}'.`
      );
    }
  }

  if (coupon.firstOrderOnly && userId) {
    const hasPriorOrder = await hasPreviousNonCancelledOrder(userId);
    if (hasPriorOrder) {
      throw new ApiError(400, `Coupon '${normalized}' is valid on first orders only.`);
    }
  }

  const hasScopeFilters =
    (coupon.eligibleProductSlugs?.length || 0) > 0 ||
    (coupon.eligibleCategorySlugs?.length || 0) > 0 ||
    (coupon.eligibleBrandSlugs?.length || 0) > 0;

  let eligibleSubtotalInr = Number(subtotalInr || 0);
  if (hasScopeFilters) {
    const matchedItems = (cartItems || []).filter((item) => {
      const pMatch =
        coupon.eligibleProductSlugs?.length > 0 &&
        coupon.eligibleProductSlugs.includes(item.productSlug);
      const cMatch =
        coupon.eligibleCategorySlugs?.length > 0 &&
        coupon.eligibleCategorySlugs.includes(item.categorySlug);
      const bMatch =
        coupon.eligibleBrandSlugs?.length > 0 &&
        coupon.eligibleBrandSlugs.includes(item.brandSlug);
      return pMatch || cMatch || bMatch;
    });
    eligibleSubtotalInr = matchedItems.reduce(
      (sum, item) => sum + Number(item.lineSubtotalInr || 0),
      0
    );
    if (eligibleSubtotalInr <= 0) {
      throw new ApiError(
        400,
        `No products in your cart qualify for coupon '${normalized}'.`
      );
    }
  }

  if (Number(subtotalInr || 0) < Number(coupon.minOrderInr || 0)) {
    throw new ApiError(
      400,
      `Minimum order value of INR ${coupon.minOrderInr} required for '${normalized}'.`
    );
  }

  let discountInr = 0;
  let freeShipping = false;
  let shippingWaivedInr = 0;

  if (coupon.discountType === 'free_shipping') {
    freeShipping = true;
    shippingWaivedInr = Math.max(0, Number(shippingChargeInr || 0));
  } else if (coupon.discountType === 'percent') {
    discountInr = Math.round((eligibleSubtotalInr * Number(coupon.discountValue || 0)) / 100);
    if (coupon.maxDiscountInr > 0) {
      discountInr = Math.min(discountInr, Number(coupon.maxDiscountInr));
    }
    discountInr = Math.min(eligibleSubtotalInr, Math.max(0, discountInr));
  } else {
    discountInr = Number(coupon.discountValue || 0);
    if (coupon.maxDiscountInr > 0) {
      discountInr = Math.min(discountInr, Number(coupon.maxDiscountInr));
    }
    discountInr = Math.min(eligibleSubtotalInr, Math.max(0, discountInr));
  }

  return {
    code: coupon.code,
    name: coupon.name || coupon.code,
    description: coupon.description || '',
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountInr,
    freeShipping,
    shippingWaivedInr,
    eligibleSubtotalInr,
  };
};

export const redeemCouponAtomically = async ({
  code,
  userId,
  userEmail = '',
  orderNumber,
  discountInr = 0,
  shippingWaivedInr = 0,
  orderTotalInr = 0,
}) => {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) return null;

  const redemptionEntry = {
    userId,
    userEmail: String(userEmail || '').trim().toLowerCase(),
    orderNumber: String(orderNumber).trim().toUpperCase(),
    discountInr: Number(discountInr || 0),
    shippingWaivedInr: Number(shippingWaivedInr || 0),
    orderTotalInr: Number(orderTotalInr || 0),
    redeemedAt: new Date(),
  };

  const totalSaved = Number(discountInr || 0) + Number(shippingWaivedInr || 0);

  if (!isDbReady()) {
    const coupon = adminMemoryStore.coupons.get(normalized);
    if (!coupon || !coupon.isActive || coupon.status !== 'active') {
      throw new ApiError(409, `Coupon '${normalized}' is no longer active.`);
    }
    if (coupon.usageLimit > 0 && Number(coupon.usedCount || 0) >= Number(coupon.usageLimit)) {
      throw new ApiError(409, `Coupon '${normalized}' has reached its total usage limit.`);
    }
    const perUserCap = coupon.isSingleUse ? 1 : Number(coupon.perCustomerLimit || 0);
    if (perUserCap > 0 && userId) {
      const userRedemptions = (coupon.redemptions || []).filter(
        (r) => String(r.userId) === String(userId)
      ).length;
      if (userRedemptions >= perUserCap) {
        throw new ApiError(409, `Coupon '${normalized}' per-customer limit reached.`);
      }
    }
    coupon.usedCount = Number(coupon.usedCount || 0) + 1;
    coupon.totalDiscountGivenInr = Number(coupon.totalDiscountGivenInr || 0) + totalSaved;
    coupon.redemptions = [...(coupon.redemptions || []), redemptionEntry];
    coupon.updatedAt = new Date();
    return coupon;
  }

  const now = new Date();
  const userObjId = new mongoose.Types.ObjectId(String(userId));
  const updated = await Coupon.findOneAndUpdate(
    {
      code: normalized,
      isActive: true,
      status: 'active',
      $and: [
        { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
        { $or: [{ expiresAt: null }, { expiresAt: { $gte: now } }] },
        { $or: [{ usageLimit: 0 }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }] },
        {
          $or: [
            { $and: [{ isSingleUse: false }, { perCustomerLimit: 0 }] },
            {
              $expr: {
                $lt: [
                  {
                    $size: {
                      $filter: {
                        input: '$redemptions',
                        as: 'r',
                        cond: { $eq: ['$$r.userId', userObjId] },
                      },
                    },
                  },
                  { $cond: ['$isSingleUse', 1, '$perCustomerLimit'] },
                ],
              },
            },
          ],
        },
      ],
    },
    {
      $inc: { usedCount: 1, totalDiscountGivenInr: totalSaved },
      $push: { redemptions: redemptionEntry },
    },
    { new: true }
  ).lean();

  if (!updated) {
    throw new ApiError(
      409,
      `Coupon '${normalized}' could not be redeemed (usage limit reached, expired, or already used).`
    );
  }
  return updated;
};

// ---------------- Automatic Promotions ----------------

export const listAdminPromotions = async ({ search = '', status = 'all' } = {}) => {
  const q = String(search || '').trim().toLowerCase();
  let all = [];
  if (!isDbReady()) {
    all = Array.from(adminMemoryStore.promotions.values());
  } else {
    all = await Promotion.find({}).sort({ createdAt: -1 }).lean();
  }

  let items = all.map((p) => ({
    ...p,
    effectiveStatus: resolveEffectiveStatus(p),
  }));
  if (q) {
    items = items.filter(
      (p) =>
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.description || '').toLowerCase().includes(q)
    );
  }
  if (status && status !== 'all') {
    items = items.filter((p) => p.effectiveStatus === status);
  }
  items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return items;
};

export const saveAdminPromotion = async (payload, existingId = null) => {
  const startsAt = normalizeDateOrNull(payload.startsAt);
  const expiresAt = normalizeDateOrNull(payload.expiresAt);
  if (startsAt && expiresAt && startsAt.getTime() >= expiresAt.getTime()) {
    throw new ApiError(400, 'Promotion end date must be after start date.');
  }

  const status = payload.status || (payload.isActive === false ? 'inactive' : 'active');
  const cleanDoc = {
    name: String(payload.name).trim(),
    description: String(payload.description || '').trim(),
    badgeText: String(payload.badgeText || '').trim(),
    promotionType: payload.promotionType,
    discountType: payload.discountType,
    discountValue: payload.discountType === 'free_shipping' ? 0 : Number(payload.discountValue || 0),
    minOrderInr: Number(payload.minOrderInr || 0),
    maxDiscountInr: Number(payload.maxDiscountInr || 0),
    startsAt,
    expiresAt,
    eligibleProductSlugs: (payload.eligibleProductSlugs || []).map((s) => s.trim()).filter(Boolean),
    eligibleCategorySlugs: (payload.eligibleCategorySlugs || []).map((s) => s.trim()).filter(Boolean),
    eligibleBrandSlugs: (payload.eligibleBrandSlugs || []).map((s) => s.trim()).filter(Boolean),
    status,
    isActive: status === 'active',
  };

  if (!isDbReady()) {
    if (existingId) {
      const existing = adminMemoryStore.promotions.get(String(existingId));
      if (!existing) throw new ApiError(404, 'Promotion campaign not found.');
      const updated = { ...existing, ...cleanDoc, updatedAt: new Date() };
      adminMemoryStore.promotions.set(String(existingId), updated);
      return { ...updated, effectiveStatus: resolveEffectiveStatus(updated) };
    }
    const id = newDevId();
    const created = { _id: id, ...cleanDoc, createdAt: new Date(), updatedAt: new Date() };
    adminMemoryStore.promotions.set(id, created);
    return { ...created, effectiveStatus: resolveEffectiveStatus(created) };
  }

  if (!existingId) {
    const created = (await Promotion.create(cleanDoc)).toObject();
    return { ...created, effectiveStatus: resolveEffectiveStatus(created) };
  }
  const updated = await Promotion.findByIdAndUpdate(
    existingId,
    { $set: cleanDoc },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'Promotion campaign not found.');
  return { ...updated, effectiveStatus: resolveEffectiveStatus(updated) };
};

export const setAdminPromotionStatus = async (promotionId, status) => {
  const isActive = status === 'active';
  if (!isDbReady()) {
    const target = adminMemoryStore.promotions.get(String(promotionId));
    if (!target) throw new ApiError(404, 'Promotion campaign not found.');
    target.status = status;
    target.isActive = isActive;
    target.updatedAt = new Date();
    return { ...target, effectiveStatus: resolveEffectiveStatus(target) };
  }
  const updated = await Promotion.findByIdAndUpdate(
    promotionId,
    { $set: { status, isActive } },
    { new: true }
  ).lean();
  if (!updated) throw new ApiError(404, 'Promotion campaign not found.');
  return { ...updated, effectiveStatus: resolveEffectiveStatus(updated) };
};

export const deleteAdminPromotion = async (promotionId) => {
  if (!isDbReady()) {
    if (!adminMemoryStore.promotions.delete(String(promotionId))) {
      throw new ApiError(404, 'Promotion campaign not found.');
    }
    return { deleted: true };
  }
  const removed = await Promotion.findByIdAndDelete(promotionId).lean();
  if (!removed) throw new ApiError(404, 'Promotion campaign not found.');
  return { deleted: true };
};

export const listActiveStorefrontPromotions = async () => {
  const now = Date.now();
  const all = !isDbReady()
    ? Array.from(adminMemoryStore.promotions.values())
    : await Promotion.find({ isActive: true, status: 'active' }).sort({ createdAt: -1 }).lean();

  return all.filter((p) => {
    if (!p.isActive || p.status !== 'active') return false;
    if (p.startsAt && new Date(p.startsAt).getTime() > now) return false;
    if (p.expiresAt && new Date(p.expiresAt).getTime() < now) return false;
    return true;
  });
};

// ---------------- Coupon & Promotion Analytics ----------------

export const getCouponAnalytics = async (daysParam = '30') => {
  const isAll = String(daysParam).toLowerCase() === 'all';
  const days = isAll ? null : Math.max(1, Number(daysParam) || 30);
  const cutoff = days ? new Date(Date.now() - days * 86400000) : null;

  let coupons = [];
  let promotions = [];
  let orders = [];

  if (!isDbReady()) {
    coupons = Array.from(adminMemoryStore.coupons.values());
    promotions = Array.from(adminMemoryStore.promotions.values());
    orders = Array.from(devStore.orders.values());
  } else {
    [coupons, promotions, orders] = await Promise.all([
      Coupon.find({}).lean(),
      Promotion.find({}).lean(),
      Order.find({ 'pricing.couponCode': { $ne: '' } })
        .select('orderNumber pricing orderStatus paymentStatus createdAt')
        .lean(),
    ]);
  }

  const enrichedCoupons = coupons.map((c) => ({
    ...c,
    effectiveStatus: resolveEffectiveStatus(c),
  }));

  const periodOrders = cutoff
    ? orders.filter((o) => o.createdAt && new Date(o.createdAt) >= cutoff)
    : orders;

  const couponOrderStats = new Map();
  let totalDiscountGivenInr = 0;
  let totalRedemptionsInPeriod = 0;

  for (const o of periodOrders) {
    const code = String(o.pricing?.couponCode || '').trim().toUpperCase();
    if (!code || o.orderStatus === 'cancelled') continue;
    const disc = Number(o.pricing?.couponDiscountInr || 0);
    const rev = Number(o.pricing?.totalAmountInr || 0);
    totalDiscountGivenInr += disc;
    totalRedemptionsInPeriod += 1;

    const cur = couponOrderStats.get(code) || {
      code,
      redemptions: 0,
      discountGivenInr: 0,
      revenueInr: 0,
    };
    cur.redemptions += 1;
    cur.discountGivenInr += disc;
    cur.revenueInr += rev;
    couponOrderStats.set(code, cur);
  }

  const mostUsedCoupons = enrichedCoupons
    .map((c) => {
      const st = couponOrderStats.get(c.code) || {
        redemptions: 0,
        discountGivenInr: 0,
        revenueInr: 0,
      };
      return {
        code: c.code,
        name: c.name || c.code,
        discountType: c.discountType,
        status: c.effectiveStatus,
        redemptions: st.redemptions,
        lifetimeUsedCount: Number(c.usedCount || 0),
        discountGivenInr: Math.round(st.discountGivenInr),
        revenueInr: Math.round(st.revenueInr),
      };
    })
    .sort((a, b) => b.redemptions - a.redemptions || b.revenueInr - a.revenueInr);

  return {
    period: isAll ? 'all' : `${days}d`,
    totalCoupons: enrichedCoupons.length,
    activeCoupons: enrichedCoupons.filter((c) => c.effectiveStatus === 'active').length,
    expiredCoupons: enrichedCoupons.filter((c) => c.effectiveStatus === 'expired').length,
    inactiveCoupons: enrichedCoupons.filter((c) => c.effectiveStatus === 'inactive').length,
    totalRedemptions: totalRedemptionsInPeriod,
    totalDiscountGivenInr: Math.round(totalDiscountGivenInr),
    mostUsedCoupons,
    campaignSummary: {
      totalCampaigns: promotions.length,
      activeCampaigns: promotions.filter((p) => resolveEffectiveStatus(p) === 'active').length,
      campaigns: promotions.map((p) => ({
        _id: String(p._id),
        name: p.name,
        promotionType: p.promotionType,
        discountType: p.discountType,
        discountValue: p.discountValue,
        status: resolveEffectiveStatus(p),
        startsAt: p.startsAt,
        expiresAt: p.expiresAt,
      })),
    },
  };
};
