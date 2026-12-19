import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Ban,
  BarChart3,
  CheckCircle2,
  ClipboardCopy,
  Edit3,
  LifeBuoy,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useAdminToast } from '../components/AdminToast';
import { adminApi } from '../services/adminApi';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminTableSkeleton,
  AdminStatCard,
  AdminStatusBadge,
} from '../components/AdminPrimitives';

const formatInr = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;
const formatDate = (val) => (val ? new Date(val).toLocaleDateString('en-IN') : '—');
const formatDateTime = (val) =>
  val ? new Date(val).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export default function AdminCustomersPage() {
  const { admin } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const showToast = useCallback(
    (msg, type = 'success') => pushToast({ title: msg, type }),
    [pushToast]
  );
  const isAdmin = admin?.role === 'admin';

  const [activeTab, setActiveTab] = useState('customers');

  // Customers state
  const [customersData, setCustomersData] = useState({
    items: [],
    summary: { totalCustomers: 0, activeCustomers: 0, blockedCustomers: 0, customersWithOrders: 0 },
    meta: { total: 0, page: 1, limit: 12, totalPages: 1 },
  });
  const [custLoading, setCustLoading] = useState(true);
  const [custSearch, setCustSearch] = useState('');
  const [custStatus, setCustStatus] = useState('all');
  const [custHasOrders, setCustHasOrders] = useState('all');
  const [custSort, setCustSort] = useState('newest');
  const [custPage, setCustPage] = useState(1);

  // Customer Profile Modal state
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [profileSubTab, setProfileSubTab] = useState('overview');
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [customerNoteInput, setCustomerNoteInput] = useState('');
  const [addingCustomerNote, setAddingCustomerNote] = useState(false);

  // Support Tickets state
  const [ticketsData, setTicketsData] = useState({
    items: [],
    summary: { total: 0, open: 0, inProgress: 0, waitingForCustomer: 0, resolved: 0, closed: 0 },
    emailConfigured: false,
    meta: { total: 0, page: 1, limit: 12, totalPages: 1 },
  });
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketStatus, setTicketStatus] = useState('all');
  const [ticketPriority, setTicketPriority] = useState('all');
  const [ticketPage, setTicketPage] = useState(1);
  const [staffMembers, setStaffMembers] = useState([]);

  // Create Ticket Modal
  const [createTicketOpen, setCreateTicketOpen] = useState(false);
  const [ticketForm, setTicketForm] = useState({
    customerId: '',
    relatedOrderNumber: '',
    subject: '',
    description: '',
    priority: 'medium',
    assignedToUserId: '',
  });
  const [creatingTicket, setCreatingTicket] = useState(false);

  // Ticket Detail Drawer
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [ticketDetail, setTicketDetail] = useState(null);
  const [ticketDetailLoading, setTicketDetailLoading] = useState(false);
  const [ticketEdit, setTicketEdit] = useState({
    status: 'open',
    priority: 'medium',
    assignedToUserId: '',
    resolutionDetails: '',
  });
  const [savingTicketMeta, setSavingTicketMeta] = useState(false);
  const [ticketNoteInput, setTicketNoteInput] = useState('');
  const [addingTicketNote, setAddingTicketNote] = useState(false);
  const [replyForm, setReplyForm] = useState({
    subject: '',
    message: '',
    sendEmail: false,
    nextStatus: '',
  });
  const [sendingReply, setSendingReply] = useState(false);

  // Insights state
  const [insightsDays, setInsightsDays] = useState('30');
  const [insightsData, setInsightsData] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);

  const loadCustomers = useCallback(async () => {
    setCustLoading(true);
    try {
      const res = await adminApi.listCustomers({
        search: custSearch,
        status: custStatus,
        hasOrders: custHasOrders,
        sort: custSort,
        page: custPage,
        limit: 12,
      });
      setCustomersData(res.data || { items: [], summary: {}, meta: { page: 1, totalPages: 1 } });
    } catch (err) {
      showToast(err.message || 'Failed to load customers', 'error');
    } finally {
      setCustLoading(false);
    }
  }, [custSearch, custStatus, custHasOrders, custSort, custPage, showToast]);

  const loadTickets = useCallback(async () => {
    setTicketsLoading(true);
    try {
      const [tRes, sRes] = await Promise.all([
        adminApi.listSupportTickets({
          search: ticketSearch,
          status: ticketStatus,
          priority: ticketPriority,
          page: ticketPage,
          limit: 12,
        }),
        adminApi.listSupportStaff(),
      ]);
      setTicketsData(tRes.data || { items: [], summary: {}, meta: { page: 1, totalPages: 1 } });
      setStaffMembers(sRes.data || []);
    } catch (err) {
      showToast(err.message || 'Failed to load support tickets', 'error');
    } finally {
      setTicketsLoading(false);
    }
  }, [ticketSearch, ticketStatus, ticketPriority, ticketPage, showToast]);

  const loadInsights = useCallback(async () => {
    setInsightsLoading(true);
    try {
      const res = await adminApi.getCustomerInsights(insightsDays);
      setInsightsData(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load customer insights', 'error');
    } finally {
      setInsightsLoading(false);
    }
  }, [insightsDays, showToast]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    if (activeTab === 'support') loadTickets();
  }, [activeTab, loadTickets]);

  useEffect(() => {
    if (activeTab === 'insights') loadInsights();
  }, [activeTab, loadInsights]);

  const openCustomerProfile = async (customerId) => {
    setProfileOpen(true);
    setProfileLoading(true);
    setProfileSubTab('overview');
    setEditingProfile(false);
    try {
      const res = await adminApi.getCustomerProfile(customerId);
      setProfileData(res.data);
      setEditName(res.data?.customer?.name || '');
      setEditPhone(res.data?.customer?.phone || '');
    } catch (err) {
      showToast(err.message || 'Failed to load customer profile', 'error');
      setProfileOpen(false);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleToggleBlock = async (customer) => {
    if (!isAdmin) return;
    const nextBlocked = !customer.isBlocked;
    const reason = nextBlocked
      ? window.prompt('Enter reason for deactivating this customer account:', 'Policy violation')
      : '';
    if (nextBlocked && reason === null) return;
    try {
      await adminApi.setCustomerBlocked(customer._id, {
        isBlocked: nextBlocked,
        blockedReason: reason || '',
      });
      showToast(
        nextBlocked ? 'Customer account deactivated.' : 'Customer account activated.',
        'success'
      );
      loadCustomers();
      if (profileOpen && profileData?.customer?._id === customer._id) {
        openCustomerProfile(customer._id);
      }
    } catch (err) {
      showToast(err.message || 'Failed to update customer status', 'error');
    }
  };

  const handleSaveCustomerProfile = async (e) => {
    e.preventDefault();
    if (!isAdmin || !profileData?.customer?._id) return;
    setSavingProfile(true);
    try {
      await adminApi.updateCustomerProfile(profileData.customer._id, {
        name: editName,
        phone: editPhone,
      });
      showToast('Customer details updated.', 'success');
      setEditingProfile(false);
      await Promise.all([openCustomerProfile(profileData.customer._id), loadCustomers()]);
    } catch (err) {
      showToast(err.message || 'Failed to update customer profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddCustomerNote = async (e) => {
    e.preventDefault();
    if (!isAdmin || !customerNoteInput.trim() || !profileData?.customer?._id) return;
    setAddingCustomerNote(true);
    try {
      const res = await adminApi.addCustomerNote(profileData.customer._id, {
        note: customerNoteInput.trim(),
      });
      setProfileData((prev) => ({ ...prev, internalNotes: res.data || [] }));
      setCustomerNoteInput('');
      showToast('Internal note recorded.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to add internal note', 'error');
    } finally {
      setAddingCustomerNote(false);
    }
  };

  const openCreateTicketForCustomer = async (customer = null) => {
    if (staffMembers.length === 0) {
      try {
        const sRes = await adminApi.listSupportStaff();
        setStaffMembers(sRes.data || []);
      } catch {
        // ignore
      }
    }
    setTicketForm({
      customerId: customer?._id || '',
      relatedOrderNumber: '',
      subject: '',
      description: '',
      priority: 'medium',
      assignedToUserId: '',
    });
    setCreateTicketOpen(true);
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setCreatingTicket(true);
    try {
      const res = await adminApi.createSupportTicket(ticketForm);
      showToast(`Support ticket ${res.data?.ticketId || ''} created.`, 'success');
      setCreateTicketOpen(false);
      setActiveTab('support');
      loadTickets();
    } catch (err) {
      showToast(err.message || 'Failed to create support ticket', 'error');
    } finally {
      setCreatingTicket(false);
    }
  };

  const openTicketDetail = async (ticketId) => {
    setSelectedTicketId(ticketId);
    setTicketDetailLoading(true);
    try {
      const res = await adminApi.getSupportTicketDetail(ticketId);
      const t = res.data?.ticket;
      setTicketDetail(res.data);
      setTicketEdit({
        status: t?.status || 'open',
        priority: t?.priority || 'medium',
        assignedToUserId: t?.assignedTo?.userId ? String(t.assignedTo.userId) : '',
        resolutionDetails: t?.resolutionDetails || '',
      });
      setReplyForm({
        subject: `Re: ${t?.subject || ''} (${t?.ticketId || ''})`,
        message: '',
        sendEmail: Boolean(res.data?.emailConfigured),
        nextStatus: '',
      });
    } catch (err) {
      showToast(err.message || 'Failed to load ticket detail', 'error');
      setSelectedTicketId(null);
    } finally {
      setTicketDetailLoading(false);
    }
  };

  const handleSaveTicketMeta = async (e) => {
    e.preventDefault();
    if (!selectedTicketId) return;
    setSavingTicketMeta(true);
    try {
      await adminApi.updateSupportTicket(selectedTicketId, ticketEdit);
      showToast('Ticket updated.', 'success');
      await Promise.all([openTicketDetail(selectedTicketId), loadTickets()]);
    } catch (err) {
      showToast(err.message || 'Failed to update ticket', 'error');
    } finally {
      setSavingTicketMeta(false);
    }
  };

  const handleAddTicketNote = async (e) => {
    e.preventDefault();
    if (!selectedTicketId || !ticketNoteInput.trim()) return;
    setAddingTicketNote(true);
    try {
      await adminApi.addSupportTicketNote(selectedTicketId, { note: ticketNoteInput.trim() });
      setTicketNoteInput('');
      showToast('Internal staff note added.', 'success');
      await openTicketDetail(selectedTicketId);
    } catch (err) {
      showToast(err.message || 'Failed to add internal note', 'error');
    } finally {
      setAddingTicketNote(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!selectedTicketId || !replyForm.message.trim()) return;
    setSendingReply(true);
    try {
      const res = await adminApi.replySupportTicket(selectedTicketId, {
        subject: replyForm.subject,
        message: replyForm.message,
        sendEmail: replyForm.sendEmail,
        nextStatus: replyForm.nextStatus || undefined,
      });
      const payload = res.data;
      if (payload?.emailAttempted && !payload?.emailSent) {
        showToast(
          `Saved to communication log. Email was not sent (${payload.emailReason || 'SMTP not configured'}).`,
          'info'
        );
      } else if (payload?.emailSent) {
        showToast('Reply emailed to customer and logged.', 'success');
      } else {
        showToast('Draft communication saved to ticket history.', 'success');
      }
      setReplyForm((prev) => ({ ...prev, message: '', nextStatus: '' }));
      await Promise.all([openTicketDetail(selectedTicketId), loadTickets()]);
    } catch (err) {
      showToast(err.message || 'Failed to record reply', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const copyMessageText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied message to clipboard.', 'success');
    } catch {
      showToast('Unable to copy automatically.', 'error');
    }
  };

  const custSummary = customersData.summary || {};
  const custMeta = customersData.meta || { page: 1, totalPages: 1, total: 0 };
  const ticketSummary = ticketsData.summary || {};
  const ticketMeta = ticketsData.meta || { page: 1, totalPages: 1, total: 0 };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Milestone 9 · CRM & Support"
        title="Customers & Support"
        subtitle={
          isAdmin
            ? 'Manage registered customers, inspect order/payment histories, handle support tickets, and track customer analytics.'
            : 'Support & permitted customer workspace — view customer profiles and manage support tickets.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateTicketForCustomer(null)}
              className="inline-flex items-center gap-2 rounded-xl bg-accent-yellow px-4 py-2.5 text-sm font-bold text-ink-primary shadow-sm transition hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              New Support Ticket
            </button>
          </div>
        }
      />

      {/* Top Module Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        {[
          { id: 'customers', label: 'Customer Directory', icon: Users },
          { id: 'support', label: 'Support Tickets', icon: LifeBuoy },
          { id: 'insights', label: 'Customer Insights', icon: BarChart3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-surface-dark text-accent-yellow shadow-sm'
                  : 'bg-surface-secondary text-ink-secondary hover:bg-line/60 hover:text-ink-primary'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CUSTOMERS DIRECTORY */}
      {activeTab === 'customers' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <AdminStatCard
              label="Registered Customers"
              value={custSummary.totalCustomers ?? 0}
              icon={Users}
              tone="dark"
            />
            <AdminStatCard
              label="Active Accounts"
              value={custSummary.activeCustomers ?? 0}
              icon={UserCheck}
              tone="default"
            />
            <AdminStatCard
              label="Blocked Accounts"
              value={custSummary.blockedCustomers ?? 0}
              icon={Ban}
              tone="danger"
            />
            <AdminStatCard
              label="Customers With Orders"
              value={custSummary.customersWithOrders ?? 0}
              icon={Package}
              tone="warning"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface-primary p-4">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                type="search"
                value={custSearch}
                onChange={(e) => {
                  setCustSearch(e.target.value);
                  setCustPage(1);
                }}
                placeholder="Search customer name, email, or phone..."
                className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-9 pr-3 text-sm text-ink-primary focus:border-accent-yellow focus:bg-surface-primary focus:outline-none"
              />
            </div>

            <select
              value={custStatus}
              onChange={(e) => {
                setCustStatus(e.target.value);
                setCustPage(1);
              }}
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm text-ink-primary focus:border-accent-yellow focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="blocked">Deactivated / Blocked</option>
            </select>

            <select
              value={custHasOrders}
              onChange={(e) => {
                setCustHasOrders(e.target.value);
                setCustPage(1);
              }}
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm text-ink-primary focus:border-accent-yellow focus:outline-none"
            >
              <option value="all">All Order Activity</option>
              <option value="with_orders">With Orders</option>
              <option value="no_orders">No Orders Yet</option>
            </select>

            <select
              value={custSort}
              onChange={(e) => {
                setCustSort(e.target.value);
                setCustPage(1);
              }}
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm text-ink-primary focus:border-accent-yellow focus:outline-none"
            >
              <option value="newest">Newest Registered</option>
              <option value="oldest">Oldest Registered</option>
              <option value="spent_desc">Highest Total Spent</option>
              <option value="orders_desc">Most Orders</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line bg-surface-primary shadow-sm">
            {custLoading ? (
              <div className="p-5">
                <AdminTableSkeleton rows={6} />
              </div>
            ) : customersData.items.length === 0 ? (
              <AdminEmptyState
                icon={Users}
                title="No customers match your filters"
                description="Registered customer accounts will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="border-b border-line bg-surface-secondary text-xs uppercase tracking-wider text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Phone</th>
                      <th className="px-4 py-3 font-semibold">Registered</th>
                      <th className="px-4 py-3 font-semibold">Orders</th>
                      <th className="px-4 py-3 font-semibold">Total Spent</th>
                      <th className="px-4 py-3 font-semibold">Latest Order</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {customersData.items.map((c) => (
                      <tr key={c._id} className="hover:bg-surface-secondary/50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-primary">{c.name}</p>
                          <p className="text-xs text-ink-secondary">{c.email}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">{c.phone || '—'}</td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">{formatDate(c.createdAt)}</td>
                        <td className="px-4 py-3 font-semibold text-ink-primary">{c.orderCount}</td>
                        <td className="px-4 py-3 font-semibold text-ink-primary">
                          {formatInr(c.totalSpentInr)}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          {formatDate(c.latestOrderDate)}
                        </td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge status={c.isBlocked ? 'blocked' : 'active'} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openCustomerProfile(c._id)}
                              className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink-primary hover:bg-surface-secondary"
                            >
                              Profile
                            </button>
                            <button
                              type="button"
                              onClick={() => openCreateTicketForCustomer(c)}
                              className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink-primary hover:bg-accent-yellowLight"
                            >
                              Ticket
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleToggleBlock(c)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                  c.isBlocked
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-red-100 text-red-700 hover:bg-red-200'
                                }`}
                              >
                                {c.isBlocked ? 'Activate' : 'Block'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {custMeta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-line bg-surface-secondary px-4 py-3 text-xs text-ink-secondary">
                <span>
                  Page {custMeta.page} of {custMeta.totalPages} ({custMeta.total} customers)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={custPage <= 1}
                    onClick={() => setCustPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-line bg-surface-primary px-3 py-1 font-semibold text-ink-primary disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={custPage >= custMeta.totalPages}
                    onClick={() => setCustPage((p) => p + 1)}
                    className="rounded-lg border border-line bg-surface-primary px-3 py-1 font-semibold text-ink-primary disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SUPPORT TICKETS */}
      {activeTab === 'support' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <AdminStatCard
              label="Total Tickets"
              value={ticketSummary.total ?? 0}
              icon={LifeBuoy}
              tone="dark"
            />
            <AdminStatCard
              label="Open"
              value={ticketSummary.open ?? 0}
              icon={AlertCircle}
              tone="warning"
            />
            <AdminStatCard
              label="In Progress / Waiting"
              value={(ticketSummary.inProgress ?? 0) + (ticketSummary.waitingForCustomer ?? 0)}
              icon={MessageSquare}
              tone="default"
            />
            <AdminStatCard
              label="Resolved & Closed"
              value={(ticketSummary.resolved ?? 0) + (ticketSummary.closed ?? 0)}
              icon={CheckCircle2}
              tone="default"
            />
          </div>

          {!ticketsData.emailConfigured && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-accent-yellowLight p-4 text-xs text-ink-primary">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">SMTP Email Delivery Not Configured</p>
                <p className="mt-0.5 text-ink-secondary">
                  Support replies can be saved as drafts and copied directly from the ticket
                  communication history. Live email sending requires SMTP credentials in server
                  environment variables.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface-primary p-4">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                type="search"
                value={ticketSearch}
                onChange={(e) => {
                  setTicketSearch(e.target.value);
                  setTicketPage(1);
                }}
                placeholder="Search ticket ID, customer, subject, or order #..."
                className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-9 pr-3 text-sm text-ink-primary focus:border-accent-yellow focus:bg-surface-primary focus:outline-none"
              />
            </div>

            <select
              value={ticketStatus}
              onChange={(e) => {
                setTicketStatus(e.target.value);
                setTicketPage(1);
              }}
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm text-ink-primary focus:border-accent-yellow focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_for_customer">Waiting for Customer</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>

            <select
              value={ticketPriority}
              onChange={(e) => {
                setTicketPriority(e.target.value);
                setTicketPage(1);
              }}
              className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm text-ink-primary focus:border-accent-yellow focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line bg-surface-primary shadow-sm">
            {ticketsLoading ? (
              <div className="p-5">
                <AdminTableSkeleton rows={5} />
              </div>
            ) : ticketsData.items.length === 0 ? (
              <AdminEmptyState
                icon={LifeBuoy}
                title="No support tickets found"
                description="Create a support ticket to track customer issues, order inquiries, and resolutions."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="border-b border-line bg-surface-secondary text-xs uppercase tracking-wider text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Ticket ID</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Subject</th>
                      <th className="px-4 py-3 font-semibold">Order</th>
                      <th className="px-4 py-3 font-semibold">Priority</th>
                      <th className="px-4 py-3 font-semibold">Assigned To</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Updated</th>
                      <th className="px-4 py-3 text-right font-semibold">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {ticketsData.items.map((t) => (
                      <tr key={t.ticketId} className="hover:bg-surface-secondary/50">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-ink-primary">
                          {t.ticketId}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-primary">{t.customerName}</p>
                          <p className="text-xs text-ink-secondary">{t.customerEmail}</p>
                        </td>
                        <td className="max-w-[240px] truncate px-4 py-3 font-medium text-ink-primary">
                          {t.subject}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                          {t.relatedOrderNumber || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge status={t.priority} />
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          {t.assignedTo?.name || 'Unassigned'}
                        </td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge status={t.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          {formatDate(t.updatedAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openTicketDetail(t.ticketId)}
                            className="rounded-lg bg-surface-dark px-3 py-1.5 text-xs font-semibold text-accent-yellow hover:opacity-90"
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {ticketMeta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-line bg-surface-secondary px-4 py-3 text-xs text-ink-secondary">
                <span>
                  Page {ticketMeta.page} of {ticketMeta.totalPages} ({ticketMeta.total} tickets)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={ticketPage <= 1}
                    onClick={() => setTicketPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-line bg-surface-primary px-3 py-1 font-semibold text-ink-primary disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={ticketPage >= ticketMeta.totalPages}
                    onClick={() => setTicketPage((p) => p + 1)}
                    className="rounded-lg border border-line bg-surface-primary px-3 py-1 font-semibold text-ink-primary disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CUSTOMER INSIGHTS */}
      {activeTab === 'insights' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg font-bold text-ink-primary">
              Customer Analytics & Purchasing Behaviour
            </h2>
            <div className="flex items-center gap-2">
              {['7', '30', '90', 'all'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setInsightsDays(d)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    insightsDays === d
                      ? 'bg-accent-yellow text-ink-primary'
                      : 'border border-line bg-surface-primary text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {d === 'all' ? 'All Time' : `Last ${d}D`}
                </button>
              ))}
              <button
                type="button"
                onClick={loadInsights}
                className="rounded-xl border border-line bg-surface-primary p-2 text-ink-secondary hover:text-ink-primary"
                aria-label="Refresh insights"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {insightsLoading || !insightsData ? (
            <div className="rounded-2xl border border-line bg-surface-primary p-6">
              <AdminTableSkeleton rows={5} />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <AdminStatCard
                  label="Total Registered"
                  value={insightsData.totalRegisteredCustomers}
                  hint={`${insightsData.newCustomers} new in selected period`}
                  icon={Users}
                  tone="dark"
                />
                <AdminStatCard
                  label="Repeat Customers"
                  value={insightsData.repeatCustomers}
                  hint={`${insightsData.customersWithNoOrders} with no orders`}
                  icon={RotateCcw}
                  tone="warning"
                />
                <AdminStatCard
                  label="Avg Order Value"
                  value={formatInr(insightsData.averageCustomerOrderValueInr)}
                  hint="Paid non-cancelled orders"
                  icon={BarChart3}
                  tone="default"
                />
                <AdminStatCard
                  label="Order Frequency"
                  value={`${insightsData.customerOrderFrequency}x`}
                  hint="Orders per buying customer"
                  icon={Activity}
                  tone="default"
                />
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
                  <h3 className="font-heading text-base font-bold text-ink-primary">
                    Customer Segments
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Distribution across no-order, single-order, and repeat buyers
                  </p>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={insightsData.spendingSegments || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                        <XAxis dataKey="segment" tick={{ fontSize: 12, fill: '#555555' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#555555' }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#EAB308" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-line bg-surface-primary p-5 shadow-sm">
                  <h3 className="font-heading text-base font-bold text-ink-primary">
                    Registration Trend
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Daily customer sign-ups in selected range
                  </p>
                  <div className="mt-4 h-64">
                    {insightsData.registrationTrend?.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={insightsData.registrationTrend}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#555555' }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#555555' }} />
                          <Tooltip />
                          <Bar dataKey="registrations" fill="#171717" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-ink-secondary">
                        No customer registrations in this date window.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-line bg-surface-primary shadow-sm">
                <div className="border-b border-line px-5 py-4">
                  <h3 className="font-heading text-base font-bold text-ink-primary">
                    Top Customers by Actual Spend
                  </h3>
                </div>
                {insightsData.topCustomers?.length === 0 ? (
                  <AdminEmptyState
                    icon={Users}
                    title="No customer order spend yet"
                    description="Top spending customers will populate once paid orders are recorded."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead className="border-b border-line bg-surface-secondary text-xs uppercase text-ink-secondary">
                        <tr>
                          <th className="px-4 py-3">Customer</th>
                          <th className="px-4 py-3">Orders</th>
                          <th className="px-4 py-3">Total Spent</th>
                          <th className="px-4 py-3">Latest Order</th>
                          <th className="px-4 py-3 text-right">Profile</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {insightsData.topCustomers.map((tc) => (
                          <tr key={tc._id} className="hover:bg-surface-secondary/40">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-ink-primary">{tc.name}</p>
                              <p className="text-xs text-ink-secondary">{tc.email}</p>
                            </td>
                            <td className="px-4 py-3 font-semibold">{tc.orderCount}</td>
                            <td className="px-4 py-3 font-bold text-ink-primary">
                              {formatInr(tc.totalSpentInr)}
                            </td>
                            <td className="px-4 py-3 text-xs text-ink-secondary">
                              {formatDate(tc.latestOrderDate)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openCustomerProfile(tc._id)}
                                className="rounded-lg border border-line px-3 py-1 text-xs font-semibold hover:bg-surface-secondary"
                              >
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* CUSTOMER PROFILE MODAL */}
      {profileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-surface-primary shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <div>
                <h3 className="font-heading text-lg font-bold text-ink-primary">
                  {profileData?.customer?.name || 'Customer Profile'}
                </h3>
                <p className="text-xs text-ink-secondary">
                  {profileData?.customer?.email || 'Loading account details...'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-secondary hover:text-ink-primary"
                aria-label="Close customer profile"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {profileLoading || !profileData ? (
              <div className="p-6">
                <AdminTableSkeleton rows={6} />
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-6">
                {/* Summary Strip */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-line bg-surface-secondary p-3">
                    <p className="text-[11px] font-semibold uppercase text-ink-secondary">Orders</p>
                    <p className="mt-1 font-heading text-lg font-bold text-ink-primary">
                      {profileData.stats?.orderCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-surface-secondary p-3">
                    <p className="text-[11px] font-semibold uppercase text-ink-secondary">
                      Total Spent
                    </p>
                    <p className="mt-1 font-heading text-lg font-bold text-ink-primary">
                      {formatInr(profileData.stats?.totalSpentInr)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-surface-secondary p-3">
                    <p className="text-[11px] font-semibold uppercase text-ink-secondary">
                      Avg Order
                    </p>
                    <p className="mt-1 font-heading text-lg font-bold text-ink-primary">
                      {formatInr(profileData.stats?.averageOrderValueInr)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-surface-secondary p-3">
                    <p className="text-[11px] font-semibold uppercase text-ink-secondary">
                      Support Tickets
                    </p>
                    <p className="mt-1 font-heading text-lg font-bold text-ink-primary">
                      {profileData.stats?.ticketCount ?? 0}
                    </p>
                  </div>
                </div>

                {/* Profile Subtabs */}
                <div className="mt-5 flex flex-wrap gap-2 border-b border-line pb-3">
                  {[
                    { id: 'overview', label: 'Details & Addresses' },
                    { id: 'orders', label: `Orders (${profileData.orders?.length || 0})` },
                    { id: 'payments', label: `Payments (${profileData.payments?.length || 0})` },
                    {
                      id: 'returns',
                      label: `Returns/Cancellations (${profileData.returnsAndCancellations?.length || 0})`,
                    },
                    { id: 'tickets', label: `Support (${profileData.supportTickets?.length || 0})` },
                    ...(isAdmin ? [{ id: 'notes', label: 'Notes & Audit' }] : []),
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setProfileSubTab(st.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        profileSubTab === st.id
                          ? 'bg-accent-yellow text-ink-primary'
                          : 'bg-surface-secondary text-ink-secondary hover:text-ink-primary'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {/* Subtab: Overview */}
                {profileSubTab === 'overview' && (
                  <div className="mt-5 space-y-5">
                    <div className="rounded-2xl border border-line p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-heading text-sm font-bold text-ink-primary">
                          Account & Contact Details
                        </h4>
                        <div className="flex items-center gap-2">
                          <AdminStatusBadge
                            status={profileData.customer.isBlocked ? 'blocked' : 'active'}
                          />
                          {isAdmin && !editingProfile && (
                            <button
                              type="button"
                              onClick={() => setEditingProfile(true)}
                              className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold hover:bg-surface-secondary"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleToggleBlock(profileData.customer)}
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                profileData.customer.isBlocked
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {profileData.customer.isBlocked ? 'Activate' : 'Deactivate'}
                            </button>
                          )}
                        </div>
                      </div>

                      {editingProfile && isAdmin ? (
                        <form onSubmit={handleSaveCustomerProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="text-xs font-semibold text-ink-secondary">
                              Full Name
                            </label>
                            <input
                              type="text"
                              required
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-accent-yellow focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-ink-secondary">
                              Phone Number
                            </label>
                            <input
                              type="text"
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              placeholder="10-digit mobile"
                              className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-accent-yellow focus:outline-none"
                            />
                          </div>
                          <div className="flex gap-2 sm:col-span-2">
                            <button
                              type="submit"
                              disabled={savingProfile}
                              className="rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary disabled:opacity-50"
                            >
                              {savingProfile ? 'Saving...' : 'Save Changes'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProfile(false)}
                              className="rounded-xl border border-line px-4 py-2 text-xs font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                          <div>
                            <dt className="text-ink-secondary">Email</dt>
                            <dd className="mt-0.5 font-semibold text-ink-primary">
                              {profileData.customer.email}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-secondary">Phone</dt>
                            <dd className="mt-0.5 font-semibold text-ink-primary">
                              {profileData.customer.phone || 'Not provided'}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-secondary">Email Verified</dt>
                            <dd className="mt-0.5 font-semibold text-ink-primary">
                              {profileData.customer.isEmailVerified ? 'Verified' : 'Unverified'}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-secondary">Registered On</dt>
                            <dd className="mt-0.5 font-semibold text-ink-primary">
                              {formatDateTime(profileData.customer.createdAt)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-secondary">Last Login</dt>
                            <dd className="mt-0.5 font-semibold text-ink-primary">
                              {formatDateTime(profileData.customer.lastLoginAt)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-secondary">Loyalty Program</dt>
                            <dd className="mt-0.5 text-ink-secondary">
                              Not enabled on store
                            </dd>
                          </div>
                        </dl>
                      )}
                    </div>

                    <div>
                      <h4 className="mb-3 flex items-center gap-1.5 font-heading text-sm font-bold text-ink-primary">
                        <MapPin className="h-4 w-4 text-accent-yellow" />
                        Saved Delivery Addresses
                      </h4>
                      {profileData.addresses?.length === 0 ? (
                        <p className="rounded-xl border border-line bg-surface-secondary p-4 text-xs text-ink-secondary">
                          No saved delivery addresses.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {profileData.addresses.map((addr) => (
                            <div
                              key={addr._id}
                              className="rounded-xl border border-line bg-surface-secondary p-3.5 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-ink-primary">
                                  {addr.label || 'Address'} · {addr.fullName}
                                </span>
                                {addr.isDefault && (
                                  <span className="rounded bg-accent-yellow px-1.5 py-0.5 text-[10px] font-bold text-ink-primary">
                                    DEFAULT
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-ink-secondary">
                                {addr.street}
                                {addr.landmark ? `, ${addr.landmark}` : ''}, {addr.city},{' '}
                                {addr.state} — {addr.pincode}
                              </p>
                              <p className="mt-1 text-ink-secondary">Phone: {addr.phone}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Subtab: Orders */}
                {profileSubTab === 'orders' && (
                  <div className="mt-4 space-y-2.5">
                    {profileData.orders?.length === 0 ? (
                      <p className="py-8 text-center text-xs text-ink-secondary">
                        This customer has not placed any orders yet.
                      </p>
                    ) : (
                      profileData.orders.map((o) => (
                        <div
                          key={o.orderNumber}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3.5 text-xs"
                        >
                          <div>
                            <p className="font-mono font-bold text-ink-primary">#{o.orderNumber}</p>
                            <p className="text-ink-secondary">
                              {formatDateTime(o.createdAt)} · {o.itemCount} item(s) ·{' '}
                              {o.paymentMethod}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <AdminStatusBadge status={o.paymentStatus} />
                            <AdminStatusBadge status={o.orderStatus} />
                            <span className="font-heading text-sm font-bold text-ink-primary">
                              {formatInr(o.totalAmountInr)}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Subtab: Payments */}
                {profileSubTab === 'payments' && (
                  <div className="mt-4 space-y-2.5">
                    <p className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Sensitive card numbers and gateway secrets are never stored or exposed.
                    </p>
                    {profileData.payments?.length === 0 ? (
                      <p className="py-8 text-center text-xs text-ink-secondary">
                        No payment transactions recorded.
                      </p>
                    ) : (
                      profileData.payments.map((p) => (
                        <div
                          key={p._id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3.5 text-xs"
                        >
                          <div>
                            <p className="font-mono font-bold text-ink-primary">
                              Order #{p.orderNumber}
                            </p>
                            <p className="text-ink-secondary">
                              Gateway ID: {p.razorpayPaymentId || p.razorpayOrderId || '—'} ·{' '}
                              {formatDateTime(p.createdAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <AdminStatusBadge status={p.status} />
                            <span className="font-heading text-sm font-bold text-ink-primary">
                              {formatInr(p.amountInr)}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Subtab: Returns & Cancellations */}
                {profileSubTab === 'returns' && (
                  <div className="mt-4 space-y-2.5">
                    {profileData.returnsAndCancellations?.length === 0 ? (
                      <p className="py-8 text-center text-xs text-ink-secondary">
                        No returns or cancellations on record.
                      </p>
                    ) : (
                      profileData.returnsAndCancellations.map((rc) => (
                        <div
                          key={rc.orderNumber}
                          className="rounded-xl border border-line p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-ink-primary">
                              #{rc.orderNumber}
                            </span>
                            <AdminStatusBadge status={rc.orderStatus} />
                          </div>
                          <p className="mt-1 text-ink-secondary">
                            Reason:{' '}
                            {rc.returnInfo?.reason || rc.cancellationInfo?.reason || 'Not specified'}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Subtab: Support Tickets */}
                {profileSubTab === 'tickets' && (
                  <div className="mt-4 space-y-3">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          openCreateTicketForCustomer(profileData.customer);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-accent-yellow px-3 py-1.5 text-xs font-bold text-ink-primary"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Create Ticket
                      </button>
                    </div>
                    {profileData.supportTickets?.length === 0 ? (
                      <p className="py-8 text-center text-xs text-ink-secondary">
                        No support tickets for this customer.
                      </p>
                    ) : (
                      profileData.supportTickets.map((t) => (
                        <div
                          key={t.ticketId}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3.5 text-xs"
                        >
                          <div>
                            <p className="font-mono font-bold text-ink-primary">
                              {t.ticketId} · {t.subject}
                            </p>
                            <p className="text-ink-secondary">
                              Updated {formatDateTime(t.updatedAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <AdminStatusBadge status={t.priority} />
                            <AdminStatusBadge status={t.status} />
                            <button
                              type="button"
                              onClick={() => {
                                setProfileOpen(false);
                                setActiveTab('support');
                                openTicketDetail(t.ticketId);
                              }}
                              className="rounded-lg bg-surface-dark px-2.5 py-1 font-semibold text-accent-yellow"
                            >
                              Open
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Subtab: Internal Notes & Audit (Admin Only) */}
                {profileSubTab === 'notes' && isAdmin && (
                  <div className="mt-4 space-y-5">
                    <form onSubmit={handleAddCustomerNote} className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-ink-primary">
                        <Lock className="h-3.5 w-3.5 text-amber-600" />
                        Add Internal Admin Note (Never visible to customer)
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={customerNoteInput}
                        onChange={(e) => setCustomerNoteInput(e.target.value)}
                        placeholder="Record internal CRM observation or account note..."
                        className="w-full rounded-xl border border-line bg-surface-secondary p-3 text-xs focus:border-accent-yellow focus:bg-surface-primary focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={addingCustomerNote}
                        className="rounded-xl bg-surface-dark px-4 py-2 text-xs font-bold text-accent-yellow disabled:opacity-50"
                      >
                        {addingCustomerNote ? 'Saving...' : 'Save Internal Note'}
                      </button>
                    </form>

                    <div className="space-y-2">
                      <h5 className="text-xs font-bold uppercase text-ink-secondary">
                        Internal Notes
                      </h5>
                      {profileData.internalNotes?.length === 0 ? (
                        <p className="text-xs text-ink-secondary">No internal notes recorded.</p>
                      ) : (
                        profileData.internalNotes.map((n, idx) => (
                          <div
                            key={n._id || idx}
                            className="rounded-xl border border-amber-200 bg-accent-yellowLight/50 p-3 text-xs"
                          >
                            <p className="text-ink-primary">{n.note}</p>
                            <p className="mt-1 text-[11px] text-ink-secondary">
                              {n.authorName} ({n.authorRole}) · {formatDateTime(n.createdAt)}
                            </p>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="space-y-2">
                      <h5 className="text-xs font-bold uppercase text-ink-secondary">
                        Account Audit History
                      </h5>
                      {profileData.activityLogs?.length === 0 ? (
                        <p className="text-xs text-ink-secondary">No admin activity logged yet.</p>
                      ) : (
                        profileData.activityLogs.map((log, idx) => (
                          <div
                            key={log._id || idx}
                            className="flex items-center justify-between rounded-xl border border-line p-2.5 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-ink-primary">{log.action}</span>
                              {log.details && (
                                <span className="ml-2 text-ink-secondary">— {log.details}</span>
                              )}
                            </div>
                            <span className="text-[11px] text-ink-secondary">
                              {formatDateTime(log.createdAt)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CREATE SUPPORT TICKET MODAL */}
      {createTicketOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-surface-primary p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="font-heading text-lg font-bold text-ink-primary">
                Create Support Ticket
              </h3>
              <button
                type="button"
                onClick={() => setCreateTicketOpen(false)}
                className="rounded-lg p-1 text-ink-secondary hover:bg-surface-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTicket} className="mt-4 space-y-3.5 text-sm">
              <div>
                <label className="text-xs font-semibold text-ink-secondary">Customer *</label>
                <select
                  required
                  value={ticketForm.customerId}
                  onChange={(e) => setTicketForm((f) => ({ ...f, customerId: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm focus:border-accent-yellow focus:outline-none"
                >
                  <option value="">Select customer...</option>
                  {customersData.items.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-secondary">
                    Related Order # (Optional)
                  </label>
                  <input
                    type="text"
                    value={ticketForm.relatedOrderNumber}
                    onChange={(e) =>
                      setTicketForm((f) => ({ ...f, relatedOrderNumber: e.target.value }))
                    }
                    placeholder="e.g. AUR-2026..."
                    className="mt-1 w-full rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm focus:border-accent-yellow focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-secondary">Priority</label>
                  <select
                    value={ticketForm.priority}
                    onChange={(e) => setTicketForm((f) => ({ ...f, priority: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm focus:border-accent-yellow focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary">Assign Staff</label>
                <select
                  value={ticketForm.assignedToUserId}
                  onChange={(e) =>
                    setTicketForm((f) => ({ ...f, assignedToUserId: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm focus:border-accent-yellow focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {staffMembers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary">Subject *</label>
                <input
                  type="text"
                  required
                  value={ticketForm.subject}
                  onChange={(e) => setTicketForm((f) => ({ ...f, subject: e.target.value }))}
                  placeholder="Brief summary of customer issue"
                  className="mt-1 w-full rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm focus:border-accent-yellow focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary">
                  Issue Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={ticketForm.description}
                  onChange={(e) => setTicketForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Full details reported by the customer..."
                  className="mt-1 w-full rounded-xl border border-line bg-surface-secondary p-3 text-sm focus:border-accent-yellow focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateTicketOpen(false)}
                  className="rounded-xl border border-line px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTicket}
                  className="rounded-xl bg-accent-yellow px-5 py-2 text-xs font-bold text-ink-primary disabled:opacity-50"
                >
                  {creatingTicket ? 'Creating...' : 'Create Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUPPORT TICKET DETAIL MODAL */}
      {selectedTicketId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-surface-primary shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <div>
                <p className="font-mono text-xs font-bold text-amber-600">{selectedTicketId}</p>
                <h3 className="font-heading text-lg font-bold text-ink-primary">
                  {ticketDetail?.ticket?.subject || 'Loading ticket...'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedTicketId(null);
                  setTicketDetail(null);
                }}
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {ticketDetailLoading || !ticketDetail ? (
              <div className="p-6">
                <AdminTableSkeleton rows={6} />
              </div>
            ) : (
              <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-3">
                {/* Left 2 cols: Issue, Communications, Internal Notes */}
                <div className="space-y-5 lg:col-span-2">
                  <div className="rounded-2xl border border-line bg-surface-secondary p-4 text-xs">
                    <p className="font-bold text-ink-primary">
                      {ticketDetail.ticket.customerName} ({ticketDetail.ticket.customerEmail})
                    </p>
                    <p className="mt-2 whitespace-pre-line text-sm text-ink-primary">
                      {ticketDetail.ticket.description}
                    </p>
                    <p className="mt-2 text-[11px] text-ink-secondary">
                      Opened {formatDateTime(ticketDetail.ticket.createdAt)}
                    </p>
                  </div>

                  {ticketDetail.relatedOrder && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-xs">
                      <div>
                        <span className="font-mono font-bold text-ink-primary">
                          Related Order #{ticketDetail.relatedOrder.orderNumber}
                        </span>
                        <span className="ml-2 text-ink-secondary">
                          {formatInr(ticketDetail.relatedOrder.totalAmountInr)}
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        <AdminStatusBadge status={ticketDetail.relatedOrder.paymentStatus} />
                        <AdminStatusBadge status={ticketDetail.relatedOrder.orderStatus} />
                      </div>
                    </div>
                  )}

                  {/* Customer Communication Composer */}
                  <form
                    onSubmit={handleSendReply}
                    className="space-y-3 rounded-2xl border border-line p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="flex items-center gap-1.5 font-heading text-sm font-bold text-ink-primary">
                        <Send className="h-4 w-4 text-accent-yellow" />
                        Customer Communication
                      </h4>
                      <span className="text-[11px] text-ink-secondary">
                        {ticketDetail.emailConfigured ? 'SMTP Ready' : 'Draft / Copy Mode'}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={replyForm.subject}
                      onChange={(e) => setReplyForm((r) => ({ ...r, subject: e.target.value }))}
                      placeholder="Email / Reply subject"
                      className="w-full rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs focus:border-accent-yellow focus:outline-none"
                    />
                    <textarea
                      rows={3}
                      required
                      value={replyForm.message}
                      onChange={(e) => setReplyForm((r) => ({ ...r, message: e.target.value }))}
                      placeholder="Write customer-visible response..."
                      className="w-full rounded-xl border border-line bg-surface-secondary p-3 text-xs focus:border-accent-yellow focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-ink-primary">
                        <input
                          type="checkbox"
                          checked={replyForm.sendEmail}
                          disabled={!ticketDetail.emailConfigured}
                          onChange={(e) =>
                            setReplyForm((r) => ({ ...r, sendEmail: e.target.checked }))
                          }
                        />
                        Send via SMTP email
                      </label>
                      <button
                        type="submit"
                        disabled={sendingReply}
                        className="rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary disabled:opacity-50"
                      >
                        {sendingReply
                          ? 'Processing...'
                          : replyForm.sendEmail && ticketDetail.emailConfigured
                            ? 'Send Email & Log'
                            : 'Save Draft & Log'}
                      </button>
                    </div>
                  </form>

                  {/* Communication History */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase text-ink-secondary">
                      Communication History ({ticketDetail.ticket.communications?.length || 0})
                    </h4>
                    {ticketDetail.ticket.communications?.length === 0 ? (
                      <p className="text-xs text-ink-secondary">No customer replies yet.</p>
                    ) : (
                      ticketDetail.ticket.communications
                        .slice()
                        .reverse()
                        .map((c, idx) => (
                          <div
                            key={c._id || idx}
                            className="rounded-xl border border-line bg-surface-primary p-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-ink-primary">{c.subject}</span>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                    c.emailSent
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {c.emailSent ? 'EMAIL SENT' : 'DRAFT / LOGGED'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copyMessageText(c.message)}
                                  className="inline-flex items-center gap-1 rounded border border-line px-2 py-0.5 text-[11px] hover:bg-surface-secondary"
                                >
                                  <ClipboardCopy className="h-3 w-3" />
                                  Copy
                                </button>
                              </div>
                            </div>
                            <p className="mt-1.5 whitespace-pre-line text-ink-primary">
                              {c.message}
                            </p>
                            <p className="mt-1.5 text-[11px] text-ink-secondary">
                              By {c.senderName} · {formatDateTime(c.createdAt)} · {c.emailReason}
                            </p>
                          </div>
                        ))
                    )}
                  </div>

                  {/* Internal Staff Notes (Strictly separate from customer messages) */}
                  <div className="space-y-3 rounded-2xl border border-amber-200 bg-accent-yellowLight/40 p-4">
                    <h4 className="flex items-center gap-1.5 text-xs font-bold text-ink-primary">
                      <Lock className="h-3.5 w-3.5 text-amber-700" />
                      Internal Staff Notes (Not visible to customer)
                    </h4>
                    <form onSubmit={handleAddTicketNote} className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={ticketNoteInput}
                        onChange={(e) => setTicketNoteInput(e.target.value)}
                        placeholder="Add internal escalation or handoff note..."
                        className="flex-1 rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs focus:border-accent-yellow focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={addingTicketNote}
                        className="rounded-xl bg-surface-dark px-3.5 py-2 text-xs font-bold text-accent-yellow disabled:opacity-50"
                      >
                        Add Note
                      </button>
                    </form>
                    <div className="space-y-2">
                      {(ticketDetail.ticket.internalNotes || []).map((n, idx) => (
                        <div key={n._id || idx} className="rounded-lg bg-surface-primary p-2.5 text-xs">
                          <p className="text-ink-primary">{n.note}</p>
                          <p className="mt-1 text-[10px] text-ink-secondary">
                            {n.authorName} ({n.authorRole}) · {formatDateTime(n.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Col: Workflow Controls */}
                <form
                  onSubmit={handleSaveTicketMeta}
                  className="h-fit space-y-3.5 rounded-2xl border border-line bg-surface-secondary p-4 text-xs"
                >
                  <h4 className="font-heading text-sm font-bold text-ink-primary">
                    Ticket Workflow
                  </h4>
                  <div>
                    <label className="font-semibold text-ink-secondary">Status</label>
                    <select
                      value={ticketEdit.status}
                      onChange={(e) => setTicketEdit((s) => ({ ...s, status: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs focus:border-accent-yellow focus:outline-none"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="waiting_for_customer">Waiting for Customer</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-ink-secondary">Priority</label>
                    <select
                      value={ticketEdit.priority}
                      onChange={(e) => setTicketEdit((s) => ({ ...s, priority: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs focus:border-accent-yellow focus:outline-none"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-ink-secondary">Assigned Staff</label>
                    <select
                      value={ticketEdit.assignedToUserId}
                      onChange={(e) =>
                        setTicketEdit((s) => ({ ...s, assignedToUserId: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs focus:border-accent-yellow focus:outline-none"
                    >
                      <option value="">Unassigned</option>
                      {staffMembers.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name} ({s.role})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-ink-secondary">Resolution Details</label>
                    <textarea
                      rows={4}
                      value={ticketEdit.resolutionDetails}
                      onChange={(e) =>
                        setTicketEdit((s) => ({ ...s, resolutionDetails: e.target.value }))
                      }
                      placeholder="Summary of resolution or outcome..."
                      className="mt-1 w-full rounded-xl border border-line bg-surface-primary p-2.5 text-xs focus:border-accent-yellow focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingTicketMeta}
                    className="w-full rounded-xl bg-accent-yellow py-2.5 text-xs font-bold text-ink-primary disabled:opacity-50"
                  >
                    {savingTicketMeta ? 'Saving...' : 'Update Ticket'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
