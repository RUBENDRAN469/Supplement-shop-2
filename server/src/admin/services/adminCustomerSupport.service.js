import mongoose from 'mongoose';
import { Address } from '../../models/Address.model.js';

const isDbReady = () => mongoose.connection.readyState === 1;
import { Order } from '../../models/Order.model.js';
import { Payment } from '../../models/Payment.model.js';
import { User } from '../../models/User.model.js';
import { devStore, newDevId } from '../../services/devMemoryStore.js';
import { isMailerConfigured, sendCustomerSupportEmail } from '../../services/email.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { AdminActivityLog } from '../models/AdminActivityLog.model.js';
import { SupportTicket } from '../models/SupportTicket.model.js';
import { adminMemoryStore } from './adminMemoryStore.js';

const sanitizeCustomer = (u) => ({
  _id: String(u._id),
  name: u.name || '',
  email: u.email || '',
  phone: u.phone || '',
  role: u.role || 'customer',
  isBlocked: Boolean(u.isBlocked),
  blockedReason: u.blockedReason || '',
  isEmailVerified: Boolean(u.isEmailVerified),
  lastLoginAt: u.lastLoginAt || null,
  createdAt: u.createdAt || null,
  updatedAt: u.updatedAt || null,
});

const sanitizePayment = (p) => ({
  _id: String(p._id || p.razorpayOrderId || ''),
  orderNumber: p.orderNumber || '',
  razorpayOrderId: p.razorpayOrderId || '',
  razorpayPaymentId: p.razorpayPaymentId || '',
  amountInr: Number(p.amountInr || 0),
  currency: p.currency || 'INR',
  method: p.method || 'razorpay',
  status: p.status || 'created',
  createdAt: p.createdAt || null,
});

const loadAllCustomersAndOrders = async () => {
  if (!isDbReady()) {
    const users = Array.from(devStore.users.values()).filter((u) => u.role === 'customer');
    const orders = Array.from(devStore.orders.values());
    return { users, orders };
  }
  const [users, orders] = await Promise.all([
    User.find({ role: 'customer' })
      .select(
        'name email phone role isBlocked blockedReason isEmailVerified lastLoginAt internalNotes createdAt updatedAt'
      )
      .lean(),
    Order.find({})
      .select(
        'user orderNumber pricing paymentMethod paymentStatus orderStatus cancellationInfo returnInfo createdAt items'
      )
      .lean(),
  ]);
  return { users, orders };
};

const computeCustomerOrderStats = (orders) => {
  const statsMap = new Map();
  for (const o of orders) {
    const uid = String(o.user);
    const cur = statsMap.get(uid) || {
      orderCount: 0,
      nonCancelledOrders: 0,
      totalSpentInr: 0,
      latestOrderDate: null,
      orders: [],
    };
    cur.orderCount += 1;
    if (o.orderStatus !== 'cancelled') {
      cur.nonCancelledOrders += 1;
    }
    if (o.paymentStatus === 'paid' && o.orderStatus !== 'cancelled') {
      cur.totalSpentInr += Number(o.pricing?.totalAmountInr || 0);
    }
    const oDate = o.createdAt ? new Date(o.createdAt) : null;
    if (oDate && (!cur.latestOrderDate || oDate > cur.latestOrderDate)) {
      cur.latestOrderDate = oDate;
    }
    cur.orders.push({
      orderNumber: o.orderNumber,
      totalAmountInr: Number(o.pricing?.totalAmountInr || 0),
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      createdAt: o.createdAt,
    });
    statsMap.set(uid, cur);
  }
  return statsMap;
};

export const listAdminCustomersPaginated = async ({
  search = '',
  status = 'all',
  hasOrders = 'all',
  sort = 'newest',
  page = 1,
  limit = 15,
} = {}) => {
  const q = String(search || '').trim().toLowerCase();
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 15));

  const { users, orders } = await loadAllCustomersAndOrders();
  const statsMap = computeCustomerOrderStats(orders);

  const enrichedAll = users.map((u) => {
    const st = statsMap.get(String(u._id)) || {
      orderCount: 0,
      nonCancelledOrders: 0,
      totalSpentInr: 0,
      latestOrderDate: null,
      orders: [],
    };
    return {
      ...sanitizeCustomer(u),
      orderCount: st.orderCount,
      totalSpentInr: Math.round(st.totalSpentInr),
      latestOrderDate: st.latestOrderDate,
      recentOrders: st.orders
        .slice()
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5),
    };
  });

  const summary = {
    totalCustomers: enrichedAll.length,
    activeCustomers: enrichedAll.filter((c) => !c.isBlocked).length,
    blockedCustomers: enrichedAll.filter((c) => c.isBlocked).length,
    customersWithOrders: enrichedAll.filter((c) => c.orderCount > 0).length,
  };

  let filtered = enrichedAll;
  if (q) {
    filtered = filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }
  if (status === 'active') {
    filtered = filtered.filter((c) => !c.isBlocked);
  } else if (status === 'blocked') {
    filtered = filtered.filter((c) => c.isBlocked);
  }
  if (hasOrders === 'with_orders') {
    filtered = filtered.filter((c) => c.orderCount > 0);
  } else if (hasOrders === 'no_orders') {
    filtered = filtered.filter((c) => c.orderCount === 0);
  }

  filtered.sort((a, b) => {
    if (sort === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
    if (sort === 'spent_desc') return b.totalSpentInr - a.totalSpentInr;
    if (sort === 'orders_desc') return b.orderCount - a.orderCount;
    if (sort === 'name_asc') return a.name.localeCompare(b.name);
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(pageNum, totalPages);
  const items = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return {
    items,
    summary,
    meta: {
      total,
      page: safePage,
      limit: pageSize,
      totalPages,
    },
  };
};

const findCustomerRecord = async (customerId) => {
  const id = String(customerId || '').trim();
  if (!id) throw new ApiError(400, 'Customer ID is required.');

  if (!isDbReady()) {
    const user = Array.from(devStore.users.values()).find(
      (u) => String(u._id) === id && u.role === 'customer'
    );
    if (!user) throw new ApiError(404, 'Customer account not found.');
    return user;
  }

  const user = await User.findOne({ _id: id, role: 'customer' })
    .select(
      'name email phone role isBlocked blockedReason isEmailVerified lastLoginAt internalNotes createdAt updatedAt'
    )
    .lean();
  if (!user) throw new ApiError(404, 'Customer account not found.');
  return user;
};

export const getAdminCustomerProfile = async (customerId, { includeInternalNotes = true } = {}) => {
  const customerDoc = await findCustomerRecord(customerId);
  const uid = String(customerDoc._id);

  let addresses = [];
  let orders = [];
  let payments = [];
  let tickets = [];
  let activityLogs = [];

  if (!isDbReady()) {
    addresses = Array.from(devStore.addresses.get(uid) || []);
    orders = Array.from(devStore.orders.values())
      .filter((o) => String(o.user) === uid)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    payments = Array.from(devStore.payments.values())
      .filter((p) => String(p.user) === uid)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(sanitizePayment);
    tickets = Array.from(adminMemoryStore.supportTickets.values())
      .filter((t) => String(t.customerId) === uid)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    activityLogs = adminMemoryStore.activityLogs
      .filter((l) => String(l.targetId) === uid)
      .slice(0, 25);
  } else {
    const [addrDocs, orderDocs, paymentDocs, ticketDocs, logDocs] = await Promise.all([
      Address.find({ user: uid }).sort({ isDefault: -1, createdAt: -1 }).lean(),
      Order.find({ user: uid }).sort({ createdAt: -1 }).lean(),
      Payment.find({ user: uid })
        .select('orderNumber razorpayOrderId razorpayPaymentId amountInr currency method status createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      SupportTicket.find({ customerId: uid }).sort({ updatedAt: -1 }).lean(),
      AdminActivityLog.find({ targetId: uid }).sort({ createdAt: -1 }).limit(25).lean(),
    ]);
    addresses = addrDocs;
    orders = orderDocs;
    payments = paymentDocs.map(sanitizePayment);
    tickets = ticketDocs;
    activityLogs = logDocs;
  }

  const paidNonCancelled = orders.filter(
    (o) => o.paymentStatus === 'paid' && o.orderStatus !== 'cancelled'
  );
  const totalSpentInr = paidNonCancelled.reduce(
    (sum, o) => sum + Number(o.pricing?.totalAmountInr || 0),
    0
  );
  const averageOrderValueInr =
    paidNonCancelled.length > 0 ? Math.round(totalSpentInr / paidNonCancelled.length) : 0;

  const returnsAndCancellations = orders
    .filter(
      (o) =>
        o.orderStatus === 'cancelled' ||
        o.orderStatus === 'return_requested' ||
        o.orderStatus === 'return_approved' ||
        o.orderStatus === 'return_rejected' ||
        o.orderStatus === 'returned' ||
        Boolean(o.returnInfo?.status) ||
        Boolean(o.cancellationInfo?.requestStatus && o.cancellationInfo.requestStatus !== 'none')
    )
    .map((o) => ({
      orderNumber: o.orderNumber,
      orderStatus: o.orderStatus,
      totalAmountInr: Number(o.pricing?.totalAmountInr || 0),
      cancellationInfo: o.cancellationInfo || null,
      returnInfo: o.returnInfo || null,
      createdAt: o.createdAt,
    }));

  return {
    customer: sanitizeCustomer(customerDoc),
    internalNotes: includeInternalNotes
      ? (customerDoc.internalNotes || [])
          .slice()
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      : [],
    loyaltySupported: false,
    stats: {
      orderCount: orders.length,
      paidOrderCount: paidNonCancelled.length,
      totalSpentInr: Math.round(totalSpentInr),
      averageOrderValueInr,
      latestOrderDate: orders[0]?.createdAt || null,
      addressCount: addresses.length,
      ticketCount: tickets.length,
      returnOrCancellationCount: returnsAndCancellations.length,
    },
    addresses,
    orders: orders.map((o) => ({
      orderNumber: o.orderNumber,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      itemCount: (o.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0),
      totalAmountInr: Number(o.pricing?.totalAmountInr || 0),
      createdAt: o.createdAt,
    })),
    payments,
    returnsAndCancellations,
    supportTickets: tickets,
    activityLogs,
  };
};

export const updateAdminCustomerProfile = async (customerId, { name, phone = '' }) => {
  const id = String(customerId || '').trim();
  if (!isDbReady()) {
    const user = Array.from(devStore.users.values()).find(
      (u) => String(u._id) === id && u.role === 'customer'
    );
    if (!user) throw new ApiError(404, 'Customer account not found.');
    user.name = String(name).trim();
    user.phone = String(phone || '').trim();
    user.updatedAt = new Date();
    return sanitizeCustomer(user);
  }

  const user = await User.findOne({ _id: id, role: 'customer' });
  if (!user) throw new ApiError(404, 'Customer account not found.');
  user.name = String(name).trim();
  user.phone = String(phone || '').trim();
  await user.save();
  return sanitizeCustomer(user);
};

export const addAdminCustomerNote = async (customerId, { note }, adminUser) => {
  const id = String(customerId || '').trim();
  const entry = {
    _id: newDevId(),
    note: String(note).trim(),
    authorName: adminUser?.name || 'Admin',
    authorEmail: adminUser?.email || '',
    authorRole: adminUser?.role || 'admin',
    createdAt: new Date(),
  };

  if (!isDbReady()) {
    const user = Array.from(devStore.users.values()).find(
      (u) => String(u._id) === id && u.role === 'customer'
    );
    if (!user) throw new ApiError(404, 'Customer account not found.');
    user.internalNotes = [...(user.internalNotes || []), entry];
    user.updatedAt = new Date();
    return user.internalNotes.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const user = await User.findOne({ _id: id, role: 'customer' });
  if (!user) throw new ApiError(404, 'Customer account not found.');
  user.internalNotes = [
    ...(user.internalNotes || []),
    {
      note: entry.note,
      authorName: entry.authorName,
      authorEmail: entry.authorEmail,
      authorRole: entry.authorRole,
      createdAt: entry.createdAt,
    },
  ];
  await user.save();
  return user.internalNotes.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
};

export const getCustomerInsightsAnalytics = async (daysParam = '30') => {
  const { users, orders } = await loadAllCustomersAndOrders();
  const statsMap = computeCustomerOrderStats(orders);

  const isAll = String(daysParam).toLowerCase() === 'all';
  const days = isAll ? null : Math.max(1, Number(daysParam) || 30);
  const cutoff = days ? new Date(Date.now() - days * 86400000) : null;

  const newCustomers = cutoff
    ? users.filter((u) => u.createdAt && new Date(u.createdAt) >= cutoff).length
    : users.length;
  const activeCustomers = users.filter((u) => !u.isBlocked).length;
  const blockedCustomers = users.filter((u) => u.isBlocked).length;

  let repeatCustomers = 0;
  let customersWithOrders = 0;
  let customersWithNoOrders = 0;
  let totalNonCancelledOrders = 0;
  let totalPaidRevenueInr = 0;
  let paidOrderCount = 0;

  const enrichedCustomers = users.map((u) => {
    const st = statsMap.get(String(u._id)) || {
      orderCount: 0,
      nonCancelledOrders: 0,
      totalSpentInr: 0,
      latestOrderDate: null,
    };
    if (st.orderCount === 0) {
      customersWithNoOrders += 1;
    } else {
      customersWithOrders += 1;
    }
    if (st.nonCancelledOrders >= 2) {
      repeatCustomers += 1;
    }
    totalNonCancelledOrders += st.nonCancelledOrders;
    return {
      _id: String(u._id),
      name: u.name,
      email: u.email,
      orderCount: st.orderCount,
      nonCancelledOrders: st.nonCancelledOrders,
      totalSpentInr: Math.round(st.totalSpentInr),
      latestOrderDate: st.latestOrderDate,
      createdAt: u.createdAt,
    };
  });

  const periodOrders = cutoff
    ? orders.filter((o) => o.createdAt && new Date(o.createdAt) >= cutoff)
    : orders;
  for (const o of periodOrders) {
    if (o.paymentStatus === 'paid' && o.orderStatus !== 'cancelled') {
      totalPaidRevenueInr += Number(o.pricing?.totalAmountInr || 0);
      paidOrderCount += 1;
    }
  }

  const averageCustomerOrderValueInr =
    paidOrderCount > 0 ? Math.round(totalPaidRevenueInr / paidOrderCount) : 0;
  const customerOrderFrequency =
    customersWithOrders > 0
      ? Number((totalNonCancelledOrders / customersWithOrders).toFixed(2))
      : 0;

  const topCustomers = enrichedCustomers
    .filter((c) => c.totalSpentInr > 0 || c.orderCount > 0)
    .sort((a, b) => b.totalSpentInr - a.totalSpentInr || b.orderCount - a.orderCount)
    .slice(0, 8);

  const trendMap = new Map();
  const trendUsers = cutoff
    ? users.filter((u) => u.createdAt && new Date(u.createdAt) >= cutoff)
    : users;
  for (const u of trendUsers) {
    const key = new Date(u.createdAt).toISOString().slice(0, 10);
    trendMap.set(key, (trendMap.get(key) || 0) + 1);
  }
  const registrationTrend = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, registrations]) => ({ date, registrations }));

  const spendingSegments = [
    { segment: 'No Orders', count: customersWithNoOrders },
    {
      segment: 'Single Order',
      count: enrichedCustomers.filter((c) => c.orderCount > 0 && c.nonCancelledOrders < 2).length,
    },
    { segment: 'Repeat (2+)', count: repeatCustomers },
  ];

  return {
    period: isAll ? 'all' : `${days}d`,
    totalRegisteredCustomers: users.length,
    newCustomers,
    activeCustomers,
    blockedCustomers,
    repeatCustomers,
    customersWithOrders,
    customersWithNoOrders,
    averageCustomerOrderValueInr,
    customerOrderFrequency,
    topCustomers,
    registrationTrend,
    spendingSegments,
  };
};

// ---------------- Support Ticket Management ----------------

const generateTicketId = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TKT-${datePart}-${randPart}`;
};

export const listSupportStaffMembers = async () => {
  if (!isDbReady()) {
    return Array.from(devStore.users.values())
      .filter((u) => ['admin', 'staff'].includes(u.role) && !u.isBlocked)
      .map((u) => ({
        _id: String(u._id),
        name: u.name,
        email: u.email,
        role: u.role,
      }));
  }
  const staff = await User.find({ role: { $in: ['admin', 'staff'] }, isBlocked: { $ne: true } })
    .select('name email role')
    .sort({ role: 1, name: 1 })
    .lean();
  return staff.map((u) => ({
    _id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
  }));
};

const resolveAssigneeSnapshot = async (userId) => {
  if (!userId) return { name: '', email: '', role: '' };
  const id = String(userId).trim();
  if (!isDbReady()) {
    const member = Array.from(devStore.users.values()).find(
      (u) => String(u._id) === id && ['admin', 'staff'].includes(u.role)
    );
    if (!member) throw new ApiError(404, 'Assigned staff member not found.');
    return {
      userId: String(member._id),
      name: member.name,
      email: member.email,
      role: member.role,
    };
  }
  const member = await User.findOne({ _id: id, role: { $in: ['admin', 'staff'] } })
    .select('name email role')
    .lean();
  if (!member) throw new ApiError(404, 'Assigned staff member not found.');
  return {
    userId: member._id,
    name: member.name,
    email: member.email,
    role: member.role,
  };
};

export const listSupportTickets = async ({
  search = '',
  status = 'all',
  priority = 'all',
  assignedTo = 'all',
  page = 1,
  limit = 15,
} = {}) => {
  const q = String(search || '').trim().toLowerCase();
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 15));

  let allTickets = [];
  if (!isDbReady()) {
    allTickets = Array.from(adminMemoryStore.supportTickets.values());
  } else {
    allTickets = await SupportTicket.find({}).sort({ updatedAt: -1 }).lean();
  }

  const summary = {
    total: allTickets.length,
    open: allTickets.filter((t) => t.status === 'open').length,
    inProgress: allTickets.filter((t) => t.status === 'in_progress').length,
    waitingForCustomer: allTickets.filter((t) => t.status === 'waiting_for_customer').length,
    resolved: allTickets.filter((t) => t.status === 'resolved').length,
    closed: allTickets.filter((t) => t.status === 'closed').length,
  };

  let filtered = allTickets;
  if (q) {
    filtered = filtered.filter(
      (t) =>
        String(t.ticketId || '').toLowerCase().includes(q) ||
        String(t.customerName || '').toLowerCase().includes(q) ||
        String(t.customerEmail || '').toLowerCase().includes(q) ||
        String(t.subject || '').toLowerCase().includes(q) ||
        String(t.relatedOrderNumber || '').toLowerCase().includes(q)
    );
  }
  if (status && status !== 'all') {
    filtered = filtered.filter((t) => t.status === status);
  }
  if (priority && priority !== 'all') {
    filtered = filtered.filter((t) => t.priority === priority);
  }
  if (assignedTo && assignedTo !== 'all') {
    if (assignedTo === 'unassigned') {
      filtered = filtered.filter((t) => !t.assignedTo?.userId);
    } else {
      filtered = filtered.filter((t) => String(t.assignedTo?.userId || '') === assignedTo);
    }
  }

  filtered.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(pageNum, totalPages);
  const items = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return {
    items,
    summary,
    emailConfigured: isMailerConfigured(),
    meta: {
      total,
      page: safePage,
      limit: pageSize,
      totalPages,
    },
  };
};

export const getSupportTicketDetail = async (ticketId) => {
  const id = String(ticketId || '').trim().toUpperCase();
  let ticket = null;

  if (!isDbReady()) {
    ticket = adminMemoryStore.supportTickets.get(id) || null;
  } else {
    ticket = await SupportTicket.findOne({ ticketId: id }).lean();
  }
  if (!ticket) throw new ApiError(404, `Support ticket '${id}' not found.`);

  let relatedOrder = null;
  if (ticket.relatedOrderNumber) {
    if (!isDbReady()) {
      const o = devStore.orders.get(ticket.relatedOrderNumber);
      if (o) {
        relatedOrder = {
          orderNumber: o.orderNumber,
          orderStatus: o.orderStatus,
          paymentStatus: o.paymentStatus,
          totalAmountInr: Number(o.pricing?.totalAmountInr || 0),
          createdAt: o.createdAt,
        };
      }
    } else {
      const o = await Order.findOne({ orderNumber: ticket.relatedOrderNumber })
        .select('orderNumber orderStatus paymentStatus pricing createdAt')
        .lean();
      if (o) {
        relatedOrder = {
          orderNumber: o.orderNumber,
          orderStatus: o.orderStatus,
          paymentStatus: o.paymentStatus,
          totalAmountInr: Number(o.pricing?.totalAmountInr || 0),
          createdAt: o.createdAt,
        };
      }
    }
  }

  return {
    ticket,
    relatedOrder,
    emailConfigured: isMailerConfigured(),
  };
};

export const createSupportTicket = async (
  { customerId, relatedOrderNumber = '', subject, description, priority = 'medium', assignedToUserId = '' },
  adminUser
) => {
  const customer = await findCustomerRecord(customerId);
  const cleanOrderNum = String(relatedOrderNumber || '').trim().toUpperCase();

  if (cleanOrderNum) {
    const orderExists = !isDbReady()
      ? Boolean(devStore.orders.get(cleanOrderNum))
      : Boolean(await Order.exists({ orderNumber: cleanOrderNum }));
    if (!orderExists) {
      throw new ApiError(404, `Related order '${cleanOrderNum}' was not found.`);
    }
  }

  const assignedTo = assignedToUserId ? await resolveAssigneeSnapshot(assignedToUserId) : {};
  const ticketId = generateTicketId();
  const now = new Date();

  const docData = {
    ticketId,
    customerId: customer._id,
    customerName: customer.name,
    customerEmail: customer.email,
    customerPhone: customer.phone || '',
    relatedOrderNumber: cleanOrderNum,
    subject: String(subject).trim(),
    description: String(description).trim(),
    priority,
    status: 'open',
    assignedTo,
    resolutionDetails: '',
    communications: [],
    internalNotes: [],
    createdBy: {
      name: adminUser?.name || 'Staff',
      email: adminUser?.email || '',
      role: adminUser?.role || 'staff',
    },
    createdAt: now,
    updatedAt: now,
  };

  if (!isDbReady()) {
    const memTicket = { _id: ticketId, ...docData };
    adminMemoryStore.supportTickets.set(ticketId, memTicket);
    return memTicket;
  }

  const created = await SupportTicket.create(docData);
  return created.toObject();
};

export const updateSupportTicket = async (ticketId, payload) => {
  const id = String(ticketId || '').trim().toUpperCase();
  const now = new Date();
  let assigneeUpdate = undefined;
  if (payload.assignedToUserId !== undefined) {
    assigneeUpdate = payload.assignedToUserId
      ? await resolveAssigneeSnapshot(payload.assignedToUserId)
      : { name: '', email: '', role: '' };
  }

  const applyChanges = (ticket) => {
    if (payload.status) {
      ticket.status = payload.status;
      if (payload.status === 'resolved' && !ticket.resolvedAt) {
        ticket.resolvedAt = now;
      }
      if (payload.status === 'closed' && !ticket.closedAt) {
        ticket.closedAt = now;
      }
    }
    if (payload.priority) {
      ticket.priority = payload.priority;
    }
    if (assigneeUpdate !== undefined) {
      ticket.assignedTo = assigneeUpdate;
    }
    if (payload.resolutionDetails !== undefined) {
      ticket.resolutionDetails = String(payload.resolutionDetails).trim();
    }
    ticket.updatedAt = now;
  };

  if (!isDbReady()) {
    const ticket = adminMemoryStore.supportTickets.get(id);
    if (!ticket) throw new ApiError(404, `Support ticket '${id}' not found.`);
    applyChanges(ticket);
    return ticket;
  }

  const ticket = await SupportTicket.findOne({ ticketId: id });
  if (!ticket) throw new ApiError(404, `Support ticket '${id}' not found.`);
  applyChanges(ticket);
  await ticket.save();
  return ticket.toObject();
};

export const addSupportTicketInternalNote = async (ticketId, { note }, adminUser) => {
  const id = String(ticketId || '').trim().toUpperCase();
  const now = new Date();
  const entry = {
    _id: newDevId(),
    note: String(note).trim(),
    authorId: adminUser?._id,
    authorName: adminUser?.name || 'Staff',
    authorEmail: adminUser?.email || '',
    authorRole: adminUser?.role || 'staff',
    createdAt: now,
  };

  if (!isDbReady()) {
    const ticket = adminMemoryStore.supportTickets.get(id);
    if (!ticket) throw new ApiError(404, `Support ticket '${id}' not found.`);
    ticket.internalNotes = [...(ticket.internalNotes || []), entry];
    ticket.updatedAt = now;
    return ticket;
  }

  const ticket = await SupportTicket.findOne({ ticketId: id });
  if (!ticket) throw new ApiError(404, `Support ticket '${id}' not found.`);
  ticket.internalNotes = [
    ...(ticket.internalNotes || []),
    {
      note: entry.note,
      authorId: entry.authorId,
      authorName: entry.authorName,
      authorEmail: entry.authorEmail,
      authorRole: entry.authorRole,
      createdAt: now,
    },
  ];
  await ticket.save();
  return ticket.toObject();
};

export const replyToSupportTicket = async (
  ticketId,
  { subject = '', message, sendEmail = false, nextStatus },
  adminUser
) => {
  const id = String(ticketId || '').trim().toUpperCase();
  const now = new Date();

  let ticketDoc = null;
  if (!isDbReady()) {
    ticketDoc = adminMemoryStore.supportTickets.get(id);
  } else {
    ticketDoc = await SupportTicket.findOne({ ticketId: id });
  }
  if (!ticketDoc) throw new ApiError(404, `Support ticket '${id}' not found.`);

  const finalSubject =
    String(subject || '').trim() || `Re: ${ticketDoc.subject} (${ticketDoc.ticketId})`;
  let emailAttempted = false;
  let emailSent = false;
  let emailReason = '';

  if (sendEmail) {
    emailAttempted = true;
    const result = await sendCustomerSupportEmail({
      to: ticketDoc.customerEmail,
      customerName: ticketDoc.customerName,
      ticketId: ticketDoc.ticketId,
      subject: finalSubject,
      message: String(message).trim(),
      relatedOrderNumber: ticketDoc.relatedOrderNumber || '',
    });
    emailSent = Boolean(result.sent);
    emailReason = result.reason || (emailSent ? 'Delivered via SMTP' : 'SMTP not configured');
  } else {
    emailReason = 'Saved as draft (not emailed)';
  }

  const commEntry = {
    _id: newDevId(),
    channel: emailSent ? 'reply' : 'email_draft',
    senderType: adminUser?.role === 'admin' ? 'admin' : 'staff',
    senderName: adminUser?.name || 'Support Team',
    senderEmail: adminUser?.email || '',
    subject: finalSubject,
    message: String(message).trim(),
    emailAttempted,
    emailSent,
    emailReason,
    createdAt: now,
  };

  ticketDoc.communications = [...(ticketDoc.communications || []), commEntry];
  if (nextStatus) {
    ticketDoc.status = nextStatus;
    if (nextStatus === 'resolved' && !ticketDoc.resolvedAt) ticketDoc.resolvedAt = now;
    if (nextStatus === 'closed' && !ticketDoc.closedAt) ticketDoc.closedAt = now;
  }
  ticketDoc.updatedAt = now;

  if (isDbReady()) {
    await ticketDoc.save();
    ticketDoc = ticketDoc.toObject();
  }

  return {
    ticket: ticketDoc,
    emailConfigured: isMailerConfigured(),
    emailAttempted,
    emailSent,
    emailReason,
  };
};
