import mongoose from 'mongoose';
import { Category } from '../../models/Category.model.js';
import { Order } from '../../models/Order.model.js';
import { Payment } from '../../models/Payment.model.js';
import { Product } from '../../models/Product.model.js';
import { User } from '../../models/User.model.js';
import { devStore } from '../../services/devMemoryStore.js';
import { getBatchSummaryAndReports } from './adminBatch.service.js';
import { listAdminInventoryRows, listAdminProducts } from './adminCatalog.service.js';
import { listAdminStockAlerts } from './adminOperations.service.js';

const IST_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86400000;

const isDbReady = () => mongoose.connection.readyState === 1;

const istDateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: IST_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const istLabelFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TIMEZONE,
  day: 'numeric',
  month: 'short',
});

const toIstDateKey = (value) => istDateKeyFormatter.format(new Date(value));

const getIstDayStartUtc = (daysAgo = 0, refDate = new Date()) => {
  const shifted = new Date(refDate.getTime() + IST_OFFSET_MS);
  const utcMidnightShifted = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate()
  );
  return new Date(utcMidnightShifted - daysAgo * DAY_MS - IST_OFFSET_MS);
};

const computeGrowthPercent = (currentVal, previousVal) => {
  const current = Number(currentVal || 0);
  const prev = Number(previousVal || 0);
  if (prev === 0 && current === 0) return null;
  if (prev === 0 && current > 0) return 100;
  return Math.round(((current - prev) / prev) * 1000) / 10;
};

const resolveProductImageFallback = (products) => {
  const bySlug = new Map();
  const bySku = new Map();
  for (const p of products) {
    const fallbackUrl =
      p.variants?.[0]?.images?.find((img) => img.isPrimary)?.url ||
      p.variants?.[0]?.images?.[0]?.url ||
      p.images?.find((img) => img.isPrimary)?.url ||
      p.images?.[0]?.url ||
      '';
    if (p.slug) {
      bySlug.set(p.slug, {
        imageUrl: fallbackUrl,
        categoryName: p.category?.name || 'Uncategorized',
        categorySlug: p.category?.slug || 'uncategorized',
        brandName: p.brand?.name || 'Unknown',
      });
    }
    for (const v of p.variants || []) {
      if (v.sku) {
        const vUrl =
          v.images?.find((img) => img.isPrimary)?.url ||
          v.images?.[0]?.url ||
          fallbackUrl;
        bySku.set(String(v.sku).toUpperCase(), {
          imageUrl: vUrl,
          categoryName: p.category?.name || 'Uncategorized',
          categorySlug: p.category?.slug || 'uncategorized',
          brandName: p.brand?.name || 'Unknown',
        });
      }
    }
  }
  return { bySlug, bySku };
};

const buildContinuousSalesSeries = (days, now, currentMap, prevMap) => {
  const series = [];
  for (let i = 0; i < days; i += 1) {
    const daysAgo = days - 1 - i;
    const dt = getIstDayStartUtc(daysAgo, now);
    const prevDt = getIstDayStartUtc(daysAgo + days, now);
    const currentKey = toIstDateKey(dt);
    const prevKey = toIstDateKey(prevDt);
    const curBucket = currentMap.get(currentKey) || { revenueInr: 0, ordersCount: 0 };
    const prevBucket = prevMap.get(prevKey) || { revenueInr: 0, ordersCount: 0 };

    series.push({
      date: currentKey,
      label: istLabelFormatter.format(dt),
      revenueInr: Math.round(curBucket.revenueInr),
      ordersCount: curBucket.ordersCount,
      previousRevenueInr: Math.round(prevBucket.revenueInr),
      previousOrdersCount: prevBucket.ordersCount,
    });
  }
  return series;
};

const attachSharePercents = (rows) => {
  const totalRev = rows.reduce((s, r) => s + Number(r.revenueInr || 0), 0);
  return rows.map((row) => ({
    ...row,
    revenueInr: Math.round(row.revenueInr),
    sharePercent: totalRev > 0 ? Math.round((row.revenueInr / totalRev) * 1000) / 10 : 0,
  }));
};

const runMongoDashboardAggregation = async ({
  days,
  now,
  todayStartUtc,
  currentStartUtc,
  prevStartUtc,
  productMeta,
}) => {
  const [orderFacetResult] = await Order.aggregate([
    {
      $facet: {
        overallStats: [
          {
            $group: {
              _id: null,
              totalOrders: { $sum: 1 },
              paidOrders: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $ne: ['$orderStatus', 'cancelled'] },
                        { $eq: ['$paymentStatus', 'paid'] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              totalRevenueInr: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $ne: ['$orderStatus', 'cancelled'] },
                        { $eq: ['$paymentStatus', 'paid'] },
                      ],
                    },
                    { $ifNull: ['$pricing.totalAmountInr', 0] },
                    0,
                  ],
                },
              },
              pendingOrdersCount: {
                $sum: {
                  $cond: [
                    { $in: ['$orderStatus', ['pending_payment', 'confirmed', 'processing']] },
                    1,
                    0,
                  ],
                },
              },
              completedOrdersCount: {
                $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, 1, 0] },
              },
              cancellationRequestsCount: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$orderStatus', 'cancelled'] },
                        { $eq: ['$cancellationInfo.refundStatus', 'pending_gateway_review'] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              returnRequestsCount: {
                $sum: {
                  $cond: [
                    {
                      $or: [
                        { $eq: ['$orderStatus', 'return_requested'] },
                        { $eq: ['$returnInfo.status', 'requested'] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              failedPaymentsCount: {
                $sum: { $cond: [{ $eq: ['$paymentStatus', 'failed'] }, 1, 0] },
              },
              pendingPaymentsCount: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$paymentStatus', 'pending'] },
                        { $ne: ['$orderStatus', 'cancelled'] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ],
        todayStats: [
          { $match: { createdAt: { $gte: todayStartUtc }, orderStatus: { $ne: 'cancelled' } } },
          {
            $group: {
              _id: null,
              todayOrdersCount: { $sum: 1 },
              todayRevenueInr: {
                $sum: {
                  $cond: [
                    { $eq: ['$paymentStatus', 'paid'] },
                    { $ifNull: ['$pricing.totalAmountInr', 0] },
                    0,
                  ],
                },
              },
            },
          },
        ],
        periodStats: [
          { $match: { createdAt: { $gte: currentStartUtc } } },
          {
            $group: {
              _id: null,
              periodOrdersCount: {
                $sum: { $cond: [{ $ne: ['$orderStatus', 'cancelled'] }, 1, 0] },
              },
              periodPaidOrdersCount: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $ne: ['$orderStatus', 'cancelled'] },
                        { $eq: ['$paymentStatus', 'paid'] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              periodRevenueInr: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $ne: ['$orderStatus', 'cancelled'] },
                        { $eq: ['$paymentStatus', 'paid'] },
                      ],
                    },
                    { $ifNull: ['$pricing.totalAmountInr', 0] },
                    0,
                  ],
                },
              },
            },
          },
        ],
        previousPeriodStats: [
          { $match: { createdAt: { $gte: prevStartUtc, $lt: currentStartUtc } } },
          {
            $group: {
              _id: null,
              previousPeriodOrdersCount: {
                $sum: { $cond: [{ $ne: ['$orderStatus', 'cancelled'] }, 1, 0] },
              },
              previousPeriodRevenueInr: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $ne: ['$orderStatus', 'cancelled'] },
                        { $eq: ['$paymentStatus', 'paid'] },
                      ],
                    },
                    { $ifNull: ['$pricing.totalAmountInr', 0] },
                    0,
                  ],
                },
              },
            },
          },
        ],
        dailyBuckets: [
          { $match: { createdAt: { $gte: prevStartUtc }, orderStatus: { $ne: 'cancelled' } } },
          {
            $group: {
              _id: {
                $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: IST_TIMEZONE },
              },
              ordersCount: { $sum: 1 },
              revenueInr: {
                $sum: {
                  $cond: [
                    { $eq: ['$paymentStatus', 'paid'] },
                    { $ifNull: ['$pricing.totalAmountInr', 0] },
                    0,
                  ],
                },
              },
            },
          },
        ],
        topProducts: [
          { $match: { createdAt: { $gte: currentStartUtc }, orderStatus: { $ne: 'cancelled' } } },
          { $unwind: '$items' },
          {
            $group: {
              _id: {
                sku: { $ifNull: ['$items.sku', '$items.productSlug'] },
                productSlug: '$items.productSlug',
              },
              productName: { $first: '$items.productName' },
              brandName: { $first: '$items.brandName' },
              imageUrl: { $first: '$items.imageUrl' },
              unitsSold: { $sum: { $ifNull: ['$items.quantity', 0] } },
              revenueInr: { $sum: { $ifNull: ['$items.lineSubtotalInr', 0] } },
            },
          },
          { $sort: { unitsSold: -1, revenueInr: -1 } },
          { $limit: 8 },
        ],
        categoryAndBrandLines: [
          { $match: { createdAt: { $gte: currentStartUtc }, orderStatus: { $ne: 'cancelled' } } },
          { $unwind: '$items' },
          {
            $lookup: {
              from: Product.collection.name,
              localField: 'items.productSlug',
              foreignField: 'slug',
              as: 'prodDoc',
            },
          },
          {
            $lookup: {
              from: Category.collection.name,
              localField: 'prodDoc.category',
              foreignField: '_id',
              as: 'catDoc',
            },
          },
          {
            $project: {
              orderId: '$_id',
              brandName: { $ifNull: ['$items.brandName', 'Unknown'] },
              categoryName: {
                $ifNull: [{ $arrayElemAt: ['$catDoc.name', 0] }, 'Uncategorized'],
              },
              categorySlug: {
                $ifNull: [{ $arrayElemAt: ['$catDoc.slug', 0] }, 'uncategorized'],
              },
              unitsSold: { $ifNull: ['$items.quantity', 0] },
              revenueInr: { $ifNull: ['$items.lineSubtotalInr', 0] },
            },
          },
        ],
        recentOrders: [
          { $sort: { createdAt: -1 } },
          { $limit: 8 },
          {
            $lookup: {
              from: User.collection.name,
              localField: 'user',
              foreignField: '_id',
              as: 'customerDoc',
            },
          },
          {
            $project: {
              _id: 0,
              orderNumber: 1,
              customerName: {
                $ifNull: [
                  { $arrayElemAt: ['$customerDoc.name', 0] },
                  { $ifNull: ['$deliveryAddress.fullName', 'Customer'] },
                ],
              },
              itemsCount: {
                $reduce: {
                  input: { $ifNull: ['$items', []] },
                  initialValue: 0,
                  in: { $add: ['$$value', { $ifNull: ['$$this.quantity', 1] }] },
                },
              },
              totalAmountInr: { $ifNull: ['$pricing.totalAmountInr', 0] },
              orderStatus: 1,
              paymentStatus: 1,
              createdAt: 1,
            },
          },
        ],
      },
    },
  ]);

  const [customerFacet] = await User.aggregate([
    { $match: { role: 'customer' } },
    {
      $facet: {
        totalCustomers: [{ $count: 'count' }],
        newCustomers: [
          { $match: { createdAt: { $gte: currentStartUtc } } },
          { $count: 'count' },
        ],
      },
    },
  ]);

  const overall = orderFacetResult.overallStats?.[0] || {};
  const today = orderFacetResult.todayStats?.[0] || {};
  const period = orderFacetResult.periodStats?.[0] || {};
  const prevPeriod = orderFacetResult.previousPeriodStats?.[0] || {};

  const bucketLookup = new Map();
  for (const row of orderFacetResult.dailyBuckets || []) {
    bucketLookup.set(row._id, {
      revenueInr: Number(row.revenueInr || 0),
      ordersCount: Number(row.ordersCount || 0),
    });
  }

  const currentWindowKeySet = new Set();
  const prevWindowKeySet = new Set();
  for (let i = 0; i < days; i += 1) {
    currentWindowKeySet.add(toIstDateKey(getIstDayStartUtc(i, now)));
    prevWindowKeySet.add(toIstDateKey(getIstDayStartUtc(i + days, now)));
  }

  const currentSeriesMap = new Map();
  const prevSeriesMap = new Map();
  for (const [key, val] of bucketLookup.entries()) {
    if (currentWindowKeySet.has(key)) currentSeriesMap.set(key, val);
    if (prevWindowKeySet.has(key)) prevSeriesMap.set(key, val);
  }

  const categoryMap = new Map();
  const brandMap = new Map();
  for (const line of orderFacetResult.categoryAndBrandLines || []) {
    const catKey = line.categorySlug || 'uncategorized';
    const catEntry = categoryMap.get(catKey) || {
      categorySlug: catKey,
      categoryName: line.categoryName || 'Uncategorized',
      unitsSold: 0,
      revenueInr: 0,
      orderIds: new Set(),
    };
    catEntry.unitsSold += Number(line.unitsSold || 0);
    catEntry.revenueInr += Number(line.revenueInr || 0);
    catEntry.orderIds.add(String(line.orderId));
    categoryMap.set(catKey, catEntry);

    const bName = line.brandName || 'Unknown';
    const brandEntry = brandMap.get(bName) || {
      brandName: bName,
      unitsSold: 0,
      revenueInr: 0,
      orderIds: new Set(),
    };
    brandEntry.unitsSold += Number(line.unitsSold || 0);
    brandEntry.revenueInr += Number(line.revenueInr || 0);
    brandEntry.orderIds.add(String(line.orderId));
    brandMap.set(bName, brandEntry);
  }

  const topSellingProducts = (orderFacetResult.topProducts || []).map((item) => {
    const skuKey = String(item._id?.sku || '').toUpperCase();
    const slugKey = item._id?.productSlug || '';
    const meta = productMeta.bySku.get(skuKey) || productMeta.bySlug.get(slugKey) || {};
    return {
      sku: item._id?.sku || slugKey,
      productSlug: slugKey,
      productName: item.productName,
      brandName: item.brandName || meta.brandName || '',
      categoryName: meta.categoryName || '',
      imageUrl: item.imageUrl || meta.imageUrl || '',
      unitsSold: Number(item.unitsSold || 0),
      revenueInr: Math.round(Number(item.revenueInr || 0)),
    };
  });

  const salesByCategory = attachSharePercents(
    Array.from(categoryMap.values())
      .map((c) => ({
        categorySlug: c.categorySlug,
        categoryName: c.categoryName,
        unitsSold: c.unitsSold,
        revenueInr: c.revenueInr,
        ordersCount: c.orderIds.size,
      }))
      .sort((a, b) => b.revenueInr - a.revenueInr || b.unitsSold - a.unitsSold)
  );

  const salesByBrand = attachSharePercents(
    Array.from(brandMap.values())
      .map((b) => ({
        brandName: b.brandName,
        unitsSold: b.unitsSold,
        revenueInr: b.revenueInr,
        ordersCount: b.orderIds.size,
      }))
      .sort((a, b) => b.revenueInr - a.revenueInr || b.unitsSold - a.unitsSold)
  );

  return {
    overall: {
      totalOrders: overall.totalOrders || 0,
      paidOrders: overall.paidOrders || 0,
      totalRevenueInr: Math.round(overall.totalRevenueInr || 0),
      pendingOrdersCount: overall.pendingOrdersCount || 0,
      completedOrdersCount: overall.completedOrdersCount || 0,
      cancellationRequestsCount: overall.cancellationRequestsCount || 0,
      returnRequestsCount: overall.returnRequestsCount || 0,
      failedPaymentsCount: overall.failedPaymentsCount || 0,
      pendingPaymentsCount: overall.pendingPaymentsCount || 0,
    },
    today: {
      todayOrdersCount: today.todayOrdersCount || 0,
      todayRevenueInr: Math.round(today.todayRevenueInr || 0),
    },
    period: {
      periodOrdersCount: period.periodOrdersCount || 0,
      periodPaidOrdersCount: period.periodPaidOrdersCount || 0,
      periodRevenueInr: Math.round(period.periodRevenueInr || 0),
    },
    prevPeriod: {
      previousPeriodOrdersCount: prevPeriod.previousPeriodOrdersCount || 0,
      previousPeriodRevenueInr: Math.round(prevPeriod.previousPeriodRevenueInr || 0),
    },
    totalCustomers: customerFacet.totalCustomers?.[0]?.count || 0,
    newCustomersCount: customerFacet.newCustomers?.[0]?.count || 0,
    salesChart: buildContinuousSalesSeries(days, now, currentSeriesMap, prevSeriesMap),
    topSellingProducts,
    salesByCategory,
    salesByBrand,
    recentOrders: orderFacetResult.recentOrders || [],
  };
};

const runMemoryDashboardAggregation = ({
  days,
  now,
  todayStartUtc,
  currentStartUtc,
  prevStartUtc,
  productMeta,
}) => {
  const orders = Array.from(devStore.orders.values());
  const customers = Array.from(devStore.users.values()).filter((u) => u.role === 'customer');

  const todayMs = todayStartUtc.getTime();
  const currentStartMs = currentStartUtc.getTime();
  const prevStartMs = prevStartUtc.getTime();

  const validPaidOrders = orders.filter(
    (o) => o.orderStatus !== 'cancelled' && o.paymentStatus === 'paid'
  );
  const totalRevenueInr = validPaidOrders.reduce(
    (s, o) => s + Number(o.pricing?.totalAmountInr || 0),
    0
  );

  const todayOrders = orders.filter(
    (o) => o.orderStatus !== 'cancelled' && new Date(o.createdAt).getTime() >= todayMs
  );
  const todayRevenueInr = todayOrders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((s, o) => s + Number(o.pricing?.totalAmountInr || 0), 0);

  const periodOrders = orders.filter((o) => {
    const ts = new Date(o.createdAt).getTime();
    return ts >= currentStartMs && o.orderStatus !== 'cancelled';
  });
  const periodPaidOrders = periodOrders.filter((o) => o.paymentStatus === 'paid');
  const periodRevenueInr = periodPaidOrders.reduce(
    (s, o) => s + Number(o.pricing?.totalAmountInr || 0),
    0
  );

  const prevPeriodOrders = orders.filter((o) => {
    const ts = new Date(o.createdAt).getTime();
    return ts >= prevStartMs && ts < currentStartMs && o.orderStatus !== 'cancelled';
  });
  const previousPeriodRevenueInr = prevPeriodOrders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((s, o) => s + Number(o.pricing?.totalAmountInr || 0), 0);

  const currentSeriesMap = new Map();
  const prevSeriesMap = new Map();
  for (const o of orders) {
    if (o.orderStatus === 'cancelled') continue;
    const ts = new Date(o.createdAt).getTime();
    const key = toIstDateKey(ts);
    const rev = o.paymentStatus === 'paid' ? Number(o.pricing?.totalAmountInr || 0) : 0;
    if (ts >= currentStartMs) {
      const cur = currentSeriesMap.get(key) || { revenueInr: 0, ordersCount: 0 };
      cur.ordersCount += 1;
      cur.revenueInr += rev;
      currentSeriesMap.set(key, cur);
    } else if (ts >= prevStartMs && ts < currentStartMs) {
      const cur = prevSeriesMap.get(key) || { revenueInr: 0, ordersCount: 0 };
      cur.ordersCount += 1;
      cur.revenueInr += rev;
      prevSeriesMap.set(key, cur);
    }
  }

  const skuMap = new Map();
  const categoryMap = new Map();
  const brandMap = new Map();

  for (const o of periodOrders) {
    for (const item of o.items || []) {
      const skuKey = String(item.sku || item.productSlug).toUpperCase();
      const slugKey = item.productSlug || '';
      const meta = productMeta.bySku.get(skuKey) || productMeta.bySlug.get(slugKey) || {};
      const qty = Number(item.quantity || 0);
      const rev = Number(item.lineSubtotalInr || 0);

      const curProd = skuMap.get(skuKey) || {
        sku: item.sku || slugKey,
        productSlug: slugKey,
        productName: item.productName,
        brandName: item.brandName || meta.brandName || '',
        categoryName: meta.categoryName || 'Uncategorized',
        imageUrl: item.imageUrl || meta.imageUrl || '',
        unitsSold: 0,
        revenueInr: 0,
      };
      curProd.unitsSold += qty;
      curProd.revenueInr += rev;
      skuMap.set(skuKey, curProd);

      const catKey = meta.categorySlug || 'uncategorized';
      const catEntry = categoryMap.get(catKey) || {
        categorySlug: catKey,
        categoryName: meta.categoryName || 'Uncategorized',
        unitsSold: 0,
        revenueInr: 0,
        orderIds: new Set(),
      };
      catEntry.unitsSold += qty;
      catEntry.revenueInr += rev;
      catEntry.orderIds.add(String(o._id || o.orderNumber));
      categoryMap.set(catKey, catEntry);

      const bName = item.brandName || meta.brandName || 'Unknown';
      const brandEntry = brandMap.get(bName) || {
        brandName: bName,
        unitsSold: 0,
        revenueInr: 0,
        orderIds: new Set(),
      };
      brandEntry.unitsSold += qty;
      brandEntry.revenueInr += rev;
      brandEntry.orderIds.add(String(o._id || o.orderNumber));
      brandMap.set(bName, brandEntry);
    }
  }

  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 8)
    .map((o) => {
      const user = devStore.users.get(String(o.user));
      const itemsCount = (o.items || []).reduce((s, it) => s + Number(it.quantity || 1), 0);
      return {
        orderNumber: o.orderNumber,
        customerName: user?.name || o.deliveryAddress?.fullName || 'Customer',
        itemsCount,
        totalAmountInr: o.pricing?.totalAmountInr || 0,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        createdAt: o.createdAt,
      };
    });

  return {
    overall: {
      totalOrders: orders.length,
      paidOrders: validPaidOrders.length,
      totalRevenueInr: Math.round(totalRevenueInr),
      pendingOrdersCount: orders.filter((o) =>
        ['pending_payment', 'confirmed', 'processing'].includes(o.orderStatus)
      ).length,
      completedOrdersCount: orders.filter((o) => o.orderStatus === 'delivered').length,
      cancellationRequestsCount: orders.filter(
        (o) =>
          o.orderStatus === 'cancelled' &&
          o.cancellationInfo?.refundStatus === 'pending_gateway_review'
      ).length,
      returnRequestsCount: orders.filter(
        (o) => o.orderStatus === 'return_requested' || o.returnInfo?.status === 'requested'
      ).length,
      failedPaymentsCount: orders.filter((o) => o.paymentStatus === 'failed').length,
      pendingPaymentsCount: orders.filter(
        (o) => o.paymentStatus === 'pending' && o.orderStatus !== 'cancelled'
      ).length,
    },
    today: {
      todayOrdersCount: todayOrders.length,
      todayRevenueInr: Math.round(todayRevenueInr),
    },
    period: {
      periodOrdersCount: periodOrders.length,
      periodPaidOrdersCount: periodPaidOrders.length,
      periodRevenueInr: Math.round(periodRevenueInr),
    },
    prevPeriod: {
      previousPeriodOrdersCount: prevPeriodOrders.length,
      previousPeriodRevenueInr: Math.round(previousPeriodRevenueInr),
    },
    totalCustomers: customers.length,
    newCustomersCount: customers.filter((c) => new Date(c.createdAt).getTime() >= currentStartMs)
      .length,
    salesChart: buildContinuousSalesSeries(days, now, currentSeriesMap, prevSeriesMap),
    topSellingProducts: Array.from(skuMap.values())
      .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueInr - a.revenueInr)
      .slice(0, 8)
      .map((item) => ({ ...item, revenueInr: Math.round(item.revenueInr) })),
    salesByCategory: attachSharePercents(
      Array.from(categoryMap.values())
        .map((c) => ({
          categorySlug: c.categorySlug,
          categoryName: c.categoryName,
          unitsSold: c.unitsSold,
          revenueInr: c.revenueInr,
          ordersCount: c.orderIds.size,
        }))
        .sort((a, b) => b.revenueInr - a.revenueInr || b.unitsSold - a.unitsSold)
    ),
    salesByBrand: attachSharePercents(
      Array.from(brandMap.values())
        .map((b) => ({
          brandName: b.brandName,
          unitsSold: b.unitsSold,
          revenueInr: b.revenueInr,
          ordersCount: b.orderIds.size,
        }))
        .sort((a, b) => b.revenueInr - a.revenueInr || b.unitsSold - a.unitsSold)
    ),
    recentOrders,
  };
};

export const getDashboardAnalytics = async (rangeDays = 30) => {
  const days = [7, 30, 90].includes(Number(rangeDays)) ? Number(rangeDays) : 30;
  const now = new Date();
  const todayStartUtc = getIstDayStartUtc(0, now);
  const currentStartUtc = getIstDayStartUtc(days - 1, now);
  const prevStartUtc = getIstDayStartUtc(2 * days - 1, now);

  const [inventoryRows, stockAlerts, allProducts, batchReports] = await Promise.all([
    listAdminInventoryRows(),
    listAdminStockAlerts(),
    listAdminProducts({ status: 'all' }),
    getBatchSummaryAndReports(),
  ]);

  const activeProducts = allProducts.filter((p) => p.isActive !== false);
  const productMeta = resolveProductImageFallback(allProducts);

  const aggData = isDbReady()
    ? await runMongoDashboardAggregation({
        days,
        now,
        todayStartUtc,
        currentStartUtc,
        prevStartUtc,
        productMeta,
      })
    : runMemoryDashboardAggregation({
        days,
        now,
        todayStartUtc,
        currentStartUtc,
        prevStartUtc,
        productMeta,
      });

  const lowStockRows = inventoryRows.filter((r) => r.stockStatus === 'low_stock');
  const outOfStockRows = inventoryRows.filter((r) => r.stockStatus === 'out_of_stock');
  const lowStockProductSet = new Set(
    inventoryRows
      .filter((r) => r.stockStatus === 'low_stock' || r.stockStatus === 'out_of_stock')
      .map((r) => r.productSlug)
  );
  const nearExpiryRows = inventoryRows.filter((r) =>
    ['expired', '30d', '60d', '90d'].includes(r.expiryBucket)
  );
  const pendingAlertsCount = stockAlerts.filter((a) => a.status === 'pending').length;

  const { overall, today, period, prevPeriod } = aggData;

  const averageOrderValueInr =
    overall.paidOrders > 0 ? Math.round(overall.totalRevenueInr / overall.paidOrders) : 0;
  const periodAverageOrderValueInr =
    period.periodPaidOrdersCount > 0
      ? Math.round(period.periodRevenueInr / period.periodPaidOrdersCount)
      : 0;

  return {
    timezone: IST_TIMEZONE,
    currency: 'INR',
    rangeDays: days,
    metrics: {
      todayRevenueInr: today.todayRevenueInr,
      todayOrdersCount: today.todayOrdersCount,
      totalRevenueInr: overall.totalRevenueInr,
      periodRevenueInr: period.periodRevenueInr,
      previousPeriodRevenueInr: prevPeriod.previousPeriodRevenueInr,
      revenueGrowthPercent: computeGrowthPercent(
        period.periodRevenueInr,
        prevPeriod.previousPeriodRevenueInr
      ),
      totalOrders: overall.totalOrders,
      paidOrders: overall.paidOrders,
      periodOrdersCount: period.periodOrdersCount,
      previousPeriodOrdersCount: prevPeriod.previousPeriodOrdersCount,
      ordersGrowthPercent: computeGrowthPercent(
        period.periodOrdersCount,
        prevPeriod.previousPeriodOrdersCount
      ),
      pendingOrdersCount: overall.pendingOrdersCount,
      completedOrdersCount: overall.completedOrdersCount,
      newCustomersCount: aggData.newCustomersCount,
      totalCustomers: aggData.totalCustomers,
      averageOrderValueInr,
      periodAverageOrderValueInr,
      totalProductsCount: allProducts.length,
      activeProductsCount: activeProducts.length,
      lowStockCount: lowStockRows.length,
      outOfStockCount: outOfStockRows.length,
      lowStockProductsCount: lowStockProductSet.size,
      nearExpiryCount: nearExpiryRows.length,
      pendingStockAlertsCount: pendingAlertsCount,
    },
    salesChart: aggData.salesChart,
    topSellingProducts: aggData.topSellingProducts,
    salesByCategory: aggData.salesByCategory,
    salesByBrand: aggData.salesByBrand,
    recentOrders: aggData.recentOrders,
    batchSummary: batchReports.metrics,
    needsAttention: {
      pendingFulfillment: overall.pendingOrdersCount,
      cancellationRequests: overall.cancellationRequestsCount,
      returnRequests: overall.returnRequestsCount,
      lowStockSkus: lowStockRows.length,
      outOfStockSkus: outOfStockRows.length,
      nearExpiryBatches:
        batchReports.metrics.totalBatches > 0
          ? batchReports.metrics.expiredBatches + batchReports.metrics.expiring90d
          : nearExpiryRows.length,
      failedPayments: overall.failedPaymentsCount,
      pendingPayments: overall.pendingPaymentsCount,
      failedOrPendingPayments: overall.failedPaymentsCount + overall.pendingPaymentsCount,
      pendingStockAlerts: pendingAlertsCount,
    },
  };
};

const loadAllOrdersAndPayments = async () => {
  if (!isDbReady()) {
    return {
      orders: Array.from(devStore.orders.values()),
      payments: Array.from(devStore.payments.values()),
    };
  }

  const [orders, payments] = await Promise.all([
    Order.find({}).populate('user', 'name email').sort({ createdAt: -1 }).lean(),
    Payment.find({}).sort({ createdAt: -1 }).lean(),
  ]);

  return { orders, payments };
};

export const getAdminReportsData = async () => {
  const [{ orders, payments }, inventoryRows, products] = await Promise.all([
    loadAllOrdersAndPayments(),
    listAdminInventoryRows(),
    listAdminProducts({ status: 'all' }),
  ]);

  const productLookup = new Map(products.map((p) => [p.slug, p]));
  const categoryStats = new Map();
  const brandStats = new Map();
  const productPerf = new Map();

  for (const p of products) {
    const catName = p.category?.name || 'Uncategorized';
    const brandName = p.brand?.name || 'Unknown';
    if (!categoryStats.has(catName)) {
      categoryStats.set(catName, { categoryName: catName, productCount: 0, unitsSold: 0, revenueInr: 0 });
    }
    categoryStats.get(catName).productCount += 1;

    if (!brandStats.has(brandName)) {
      brandStats.set(brandName, { brandName, productCount: 0, unitsSold: 0, revenueInr: 0 });
    }
    brandStats.get(brandName).productCount += 1;
  }

  for (const o of orders) {
    if (o.orderStatus === 'cancelled') continue;
    for (const item of o.items || []) {
      const prod = productLookup.get(item.productSlug);
      const catName = prod?.category?.name || 'Uncategorized';
      const brandName = item.brandName || prod?.brand?.name || 'Unknown';
      const qty = Number(item.quantity || 0);
      const rev = Number(item.lineSubtotalInr || 0);

      if (categoryStats.has(catName)) {
        categoryStats.get(catName).unitsSold += qty;
        categoryStats.get(catName).revenueInr += rev;
      }
      if (brandStats.has(brandName)) {
        brandStats.get(brandName).unitsSold += qty;
        brandStats.get(brandName).revenueInr += rev;
      }

      const curProd = productPerf.get(item.productSlug) || {
        productSlug: item.productSlug,
        productName: item.productName,
        brandName,
        categoryName: catName,
        unitsSold: 0,
        revenueInr: 0,
      };
      curProd.unitsSold += qty;
      curProd.revenueInr += rev;
      productPerf.set(item.productSlug, curProd);
    }
  }

  const totalInventoryValueInr = inventoryRows.reduce(
    (sum, r) => sum + Number(r.priceInr || 0) * Number(r.stock || 0),
    0
  );

  const paymentSummary = {
    totalPayments: payments.length,
    capturedCount: payments.filter((p) => p.status === 'captured').length,
    capturedAmountInr: payments
      .filter((p) => p.status === 'captured')
      .reduce((s, p) => s + Number(p.amountInr || 0), 0),
    refundedCount: payments.filter((p) => p.status === 'refunded').length,
    refundedAmountInr: payments
      .filter((p) => p.status === 'refunded')
      .reduce((s, p) => s + Number(p.amountInr || 0), 0),
    failedCount: payments.filter((p) => p.status === 'failed').length,
    pendingCount: payments.filter((p) => p.status === 'created').length,
  };

  return {
    salesByStatus: ['pending_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'return_requested', 'returned'].map((st) => {
      const subset = orders.filter((o) => o.orderStatus === st);
      return {
        status: st,
        count: subset.length,
        amountInr: subset.reduce((s, o) => s + Number(o.pricing?.totalAmountInr || 0), 0),
      };
    }),
    categoryPerformance: Array.from(categoryStats.values()).sort(
      (a, b) => b.revenueInr - a.revenueInr || b.productCount - a.productCount
    ),
    brandPerformance: Array.from(brandStats.values()).sort(
      (a, b) => b.revenueInr - a.revenueInr || b.productCount - a.productCount
    ),
    productPerformance: Array.from(productPerf.values()).sort((a, b) => b.revenueInr - a.revenueInr),
    inventorySummary: {
      totalSkus: inventoryRows.length,
      totalUnitsInStock: inventoryRows.reduce((s, r) => s + Number(r.stock || 0), 0),
      totalInventoryValueInr,
      lowStockSkus: inventoryRows.filter((r) => r.stockStatus === 'low_stock').length,
      outOfStockSkus: inventoryRows.filter((r) => r.stockStatus === 'out_of_stock').length,
      nearExpirySkus: inventoryRows.filter((r) =>
        ['expired', '30d', '60d', '90d'].includes(r.expiryBucket)
      ).length,
    },
    paymentSummary,
  };
};
