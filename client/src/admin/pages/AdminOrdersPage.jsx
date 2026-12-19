import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  Package,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import ProductImage from '@/components/common/ProductImage';
import { adminApi } from '../services/adminApi';
import { useAdminToast } from '../components/AdminToast';
import {
  AdminEmptyState,
  AdminPageHeader,
  AdminStatCard,
  AdminStatusBadge,
  AdminTableSkeleton,
  CsvExportButton,
  formatDateShort,
  formatInr,
} from '../components/AdminPrimitives';

const ORDER_STATUSES = [
  'pending_payment',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'return_requested',
  'return_approved',
  'return_rejected',
  'returned',
];

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

const STATUS_WORKFLOW_STEPS = [
  { key: 'pending_payment', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

const CRITICAL_STATUS_CONFIRM = new Set(['cancelled', 'delivered', 'shipped', 'returned']);

function escHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openPrintDocument(order, mode = 'invoice') {
  const win = window.open('', '_blank', 'width=860,height=920');
  if (!win) return;

  const billing = order.billingAddress || order.deliveryAddress;
  const rowsHtml = (order.items || [])
    .map(
      (i) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e5e5e5">
          <strong>${escHtml(i.productName)}</strong><br/>
          <small>${escHtml(i.flavour)} · ${escHtml(i.sizeLabel)} · SKU: ${escHtml(i.sku)}</small>
        </td>
        <td style="padding:8px;border-bottom:1px solid #e5e5e5;text-align:center">${Number(i.quantity || 0)}</td>
        ${
          mode === 'invoice'
            ? `<td style="padding:8px;border-bottom:1px solid #e5e5e5;text-align:right">INR ${Number(i.unitPriceInr || 0)}</td>
               <td style="padding:8px;border-bottom:1px solid #e5e5e5;text-align:right">INR ${Number(i.lineSubtotalInr || 0)}</td>`
            : `<td style="padding:8px;border-bottom:1px solid #e5e5e5;text-align:right">[ ] Packed</td>`
        }
      </tr>`
    )
    .join('');

  win.document.write(`
    <!doctype html>
    <html>
      <head><title>${mode === 'invoice' ? 'Invoice' : 'Packing Slip'} #${escHtml(order.orderNumber)}</title></head>
      <body style="font-family:Inter,Arial,sans-serif;padding:28px;color:#171717">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #171717;padding-bottom:14px">
          <div>
            <h1 style="margin:0;font-size:20px;letter-spacing:0.04em">AUREA NUTRITION</h1>
            <p style="margin:4px 0 0;font-size:12px;color:#555">
              ${mode === 'invoice' ? 'Tax Invoice & Order Summary' : 'Warehouse Fulfillment Packing Slip'}
            </p>
          </div>
          <div style="text-align:right;font-size:12px;line-height:1.5">
            <strong>Order #${escHtml(order.orderNumber)}</strong><br/>
            Date: ${escHtml(new Date(order.createdAt).toLocaleDateString('en-IN'))}<br/>
            Payment: ${escHtml(order.paymentMethod || 'razorpay').toUpperCase()} (${escHtml(order.paymentStatus).toUpperCase()})
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:18px 0;font-size:12px;line-height:1.6">
          <div>
            <strong>Shipping Address:</strong><br/>
            ${escHtml(order.deliveryAddress?.fullName)} (${escHtml(order.deliveryAddress?.phone)})<br/>
            ${escHtml(order.deliveryAddress?.street)}${order.deliveryAddress?.landmark ? `, ${escHtml(order.deliveryAddress.landmark)}` : ''}<br/>
            ${escHtml(order.deliveryAddress?.city)}, ${escHtml(order.deliveryAddress?.state)} - ${escHtml(order.deliveryAddress?.pincode)}
          </div>
          ${
            mode === 'invoice'
              ? `<div>
                   <strong>Customer & Billing Address:</strong><br/>
                   ${escHtml(order.customer?.name || billing?.fullName)}<br/>
                   ${order.customer?.email ? `${escHtml(order.customer.email)}<br/>` : ''}
                   ${escHtml(billing?.street)}, ${escHtml(billing?.city)}, ${escHtml(billing?.state)} - ${escHtml(billing?.pincode)}
                 </div>`
              : `<div>
                   <strong>Dispatch Details:</strong><br/>
                   Courier: ${escHtml(order.trackingInfo?.carrier || 'Not yet assigned')}<br/>
                   Tracking ID: ${escHtml(order.trackingInfo?.trackingNumber || 'Not yet assigned')}
                 </div>`
          }
        </div>

        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:14px">
          <thead>
            <tr style="background:#f5f5f5;text-align:left">
              <th style="padding:8px">Product / Variant / SKU</th>
              <th style="padding:8px;text-align:center">Qty</th>
              ${
                mode === 'invoice'
                  ? `<th style="padding:8px;text-align:right">Unit Price</th><th style="padding:8px;text-align:right">Subtotal</th>`
                  : `<th style="padding:8px;text-align:right">QC Check</th>`
              }
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        ${
          mode === 'invoice'
            ? `<div style="margin-top:18px;text-align:right;font-size:12.5px;line-height:1.7">
                 Subtotal: INR ${Number(order.pricing?.subtotalInr || 0)}<br/>
                 Discount: -INR ${Number(order.pricing?.discountTotalInr || 0)}<br/>
                 Shipping: INR ${Number(order.pricing?.shippingChargeInr || 0)}<br/>
                 Tax / GST: ${order.pricing?.taxConfigured ? `INR ${Number(order.pricing?.taxAmountInr || 0)}` : 'Included / Not applicable'}<br/>
                 <strong style="font-size:15px">Grand Total: INR ${Number(order.pricing?.totalAmountInr || 0)}</strong>
               </div>`
            : `<p style="margin-top:20px;font-size:12px;color:#555">Verify batch number & seal integrity before sealing shipment box.</p>`
        }
        <script>window.onload = function(){ window.print(); };</script>
      </body>
    </html>
  `);
  win.document.close();
}

export default function AdminOrdersPage() {
  const { pushToast } = useAdminToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [queue, setQueue] = useState(() => {
    const q = searchParams.get('queue');
    if (q === 'cancellations' || q === 'returns') return q;
    return '';
  });
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || '');
  const [paymentFilter, setPaymentFilter] = useState(() => searchParams.get('paymentStatus') || '');
  const [refundFilter, setRefundFilter] = useState(() => searchParams.get('refundStatus') || '');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Separate controlled forms inside Order Detail Modal
  const [statusForm, setStatusForm] = useState({ orderStatus: '', reason: '' });
  const [shippingForm, setShippingForm] = useState({
    carrier: '',
    trackingNumber: '',
    trackingUrl: '',
    shippingNote: '',
    updateStatusToShipped: false,
  });
  const [decisionNote, setDecisionNote] = useState('');
  const [refundNote, setRefundNote] = useState('');
  const [refundAmount, setRefundAmount] = useState('');

  const loadSummary = useCallback(async () => {
    try {
      const res = await adminApi.getOrdersSummary();
      setSummary(res.data || null);
    } catch {
      // Summary error is non-blocking; main list shows error state
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.listOrders({
        search,
        status: statusFilter,
        paymentStatus: paymentFilter,
        refundStatus: refundFilter,
        queue,
        sort,
        from: fromDate,
        to: toDate,
        page,
        limit: 15,
      });
      setOrders(res.data || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: (res.data || []).length });
    } catch (err) {
      setError(err.message || 'Failed to load orders.');
      pushToast({ title: 'Error loading orders', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, paymentFilter, refundFilter, queue, sort, fromDate, toDate, page, pushToast]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    const t = window.setTimeout(loadOrders, 180);
    return () => window.clearTimeout(t);
  }, [loadOrders]);

  const hydrateDetail = useCallback((detailData) => {
    const ord = detailData?.order;
    setSelectedDetail(detailData);
    setStatusForm({
      orderStatus: ord?.orderStatus || 'confirmed',
      reason: '',
    });
    setShippingForm({
      carrier: ord?.trackingInfo?.carrier || '',
      trackingNumber: ord?.trackingInfo?.trackingNumber || '',
      trackingUrl: ord?.trackingInfo?.trackingUrl || '',
      shippingNote: ord?.trackingInfo?.shippingNote || '',
      updateStatusToShipped: false,
    });
    setDecisionNote('');
    setRefundNote('');
    setRefundAmount(String(ord?.pricing?.totalAmountInr || ''));
  }, []);

  const openOrder = useCallback(
    async (orderNumber) => {
      setDetailLoading(true);
      try {
        const res = await adminApi.getOrderDetail(orderNumber);
        hydrateDetail(res.data);
      } catch (err) {
        pushToast({ title: 'Failed to open order', message: err.message, type: 'error' });
      } finally {
        setDetailLoading(false);
      }
    },
    [hydrateDetail, pushToast]
  );

  useEffect(() => {
    const orderParam = searchParams.get('order');
    if (orderParam) {
      openOrder(orderParam);
      const next = new URLSearchParams(searchParams);
      next.delete('order');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, openOrder, setSearchParams]);

  const refreshAfterMutation = async (updatedData, toastTitle, toastMessage) => {
    hydrateDetail(updatedData);
    pushToast({ title: toastTitle, message: toastMessage });
    loadOrders();
    loadSummary();
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDetail?.order) return;
    const ord = selectedDetail.order;

    if (!statusForm.reason.trim()) {
      pushToast({
        title: 'Reason required',
        message: 'Enter a clear status update reason for customer timeline and audit history.',
        type: 'error',
      });
      return;
    }

    if (
      statusForm.orderStatus !== ord.orderStatus &&
      CRITICAL_STATUS_CONFIRM.has(statusForm.orderStatus)
    ) {
      const confirmed = window.confirm(
        `Confirm changing Order #${ord.orderNumber} status to "${statusForm.orderStatus.replace(/_/g, ' ')}"?`
      );
      if (!confirmed) return;
    }

    setSaving(true);
    try {
      const res = await adminApi.updateOrderStatus(ord.orderNumber, {
        orderStatus: statusForm.orderStatus,
        reason: statusForm.reason.trim(),
      });
      await refreshAfterMutation(
        res.data,
        'Order status updated',
        `Order #${ord.orderNumber} updated to ${res.data?.order?.orderStatus}.`
      );
    } catch (err) {
      pushToast({ title: 'Status transition blocked', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleShippingSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDetail?.order) return;
    const ord = selectedDetail.order;
    setSaving(true);
    try {
      const res = await adminApi.updateOrderShipping(ord.orderNumber, shippingForm);
      await refreshAfterMutation(
        res.data,
        'Shipping details saved',
        `Tracking details synced to customer timeline for #${ord.orderNumber}.`
      );
    } catch (err) {
      pushToast({ title: 'Shipping update failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleCancellationDecision = async (decision) => {
    if (!selectedDetail?.order) return;
    if (!decisionNote.trim()) {
      pushToast({
        title: 'Decision note required',
        message: 'Provide a note before approving or rejecting cancellation.',
        type: 'error',
      });
      return;
    }
    const confirmed = window.confirm(
      `Confirm ${decision === 'approve' ? 'APPROVING' : 'REJECTING'} cancellation for Order #${selectedDetail.order.orderNumber}?`
    );
    if (!confirmed) return;

    setSaving(true);
    try {
      const res = await adminApi.decideCancellation(selectedDetail.order.orderNumber, {
        decision,
        note: decisionNote.trim(),
      });
      await refreshAfterMutation(
        res.data,
        'Cancellation updated',
        `Cancellation decision (${decision}) recorded.`
      );
    } catch (err) {
      pushToast({ title: 'Cancellation decision failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleReturnDecision = async (decision) => {
    if (!selectedDetail?.order) return;
    if (!decisionNote.trim()) {
      pushToast({
        title: 'Decision note required',
        message: 'Provide a review note before recording a return decision.',
        type: 'error',
      });
      return;
    }
    const confirmed = window.confirm(
      `Confirm "${decision}" return action for Order #${selectedDetail.order.orderNumber}?`
    );
    if (!confirmed) return;

    setSaving(true);
    try {
      const res = await adminApi.decideReturn(selectedDetail.order.orderNumber, {
        decision,
        note: decisionNote.trim(),
      });
      await refreshAfterMutation(
        res.data,
        'Return workflow updated',
        `Return decision (${decision}) saved to customer timeline.`
      );
    } catch (err) {
      pushToast({ title: 'Return decision failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleRazorpayRefund = async () => {
    if (!selectedDetail?.order) return;
    const ord = selectedDetail.order;
    const amt = Number(refundAmount || ord.pricing?.totalAmountInr || 0);
    const confirmed = window.confirm(
      `Initiate Razorpay Test-Mode refund of INR ${amt} for Order #${ord.orderNumber}?`
    );
    if (!confirmed) return;

    setSaving(true);
    try {
      const res = await adminApi.initiateOrderRefund(ord.orderNumber, {
        amountInr: amt,
        note: refundNote.trim() || 'Admin refund via Razorpay',
      });
      await refreshAfterMutation(
        res.data,
        'Razorpay refund response recorded',
        `Refund status: ${res.data?.order?.cancellationInfo?.refundStatus || 'updated'}.`
      );
    } catch (err) {
      pushToast({ title: 'Razorpay refund failed', message: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const ord = selectedDetail?.order;
  const allowedNextStatuses = selectedDetail?.allowedTransitions || [];
  const statusSelectChoices = ord
    ? Array.from(new Set([ord.orderStatus, ...allowedNextStatuses]))
    : ORDER_STATUSES;
  const totalSummary = summary || {};

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Order Management"
        title="Orders, Fulfillment & Refunds"
        subtitle="Track order workflows, update courier tracking, review cancellation & return requests, and process verified Razorpay test refunds."
        actions={
          <CsvExportButton
            filename="aurea-orders.csv"
            rows={orders}
            headers={[
              { label: 'Order Number', key: 'orderNumber' },
              { label: 'Customer', get: (r) => r.customer?.name || r.deliveryAddress?.fullName || '' },
              { label: 'Email', get: (r) => r.customer?.email || '' },
              {
                label: 'Items Count',
                get: (r) => (r.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0),
              },
              { label: 'Total INR', get: (r) => r.pricing?.totalAmountInr || 0 },
              { label: 'Order Status', key: 'orderStatus' },
              { label: 'Payment Method', key: 'paymentMethod' },
              { label: 'Payment Status', key: 'paymentStatus' },
              { label: 'Tracking', get: (r) => r.trackingInfo?.trackingNumber || '' },
              { label: 'Created At', key: 'createdAt' },
            ]}
          />
        }
      />

      {/* Order Analytics Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        <AdminStatCard label="Total Orders" value={totalSummary.totalOrders ?? 0} icon={ShoppingBag} tone="dark" />
        <AdminStatCard label="Pending" value={totalSummary.pendingOrders ?? 0} icon={Clock} tone="warning" />
        <AdminStatCard label="Processing" value={totalSummary.processingOrders ?? 0} icon={Package} />
        <AdminStatCard label="Shipped" value={totalSummary.shippedOrders ?? 0} icon={Truck} />
        <AdminStatCard label="Delivered" value={totalSummary.deliveredOrders ?? 0} icon={CheckCircle2} />
        <AdminStatCard label="Cancelled" value={totalSummary.cancelledOrders ?? 0} icon={Ban} tone="danger" />
        <AdminStatCard label="Returns" value={totalSummary.returnRequests ?? 0} icon={RotateCcw} tone="warning" />
      </div>

      {/* Section Tabs: All Orders vs Cancellation Requests vs Return Requests */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
        {[
          { id: '', label: 'All Orders', count: totalSummary.totalOrders ?? 0 },
          {
            id: 'cancellations',
            label: 'Cancellation & Refund Queue',
            count: totalSummary.cancellationQueueCount ?? 0,
          },
          {
            id: 'returns',
            label: 'Return Requests',
            count: totalSummary.returnRequests ?? 0,
          },
        ].map((tab) => {
          const active = queue === tab.id;
          return (
            <button
              key={tab.id || 'all'}
              type="button"
              onClick={() => {
                setQueue(tab.id);
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                active
                  ? 'bg-surface-dark text-accent-yellow shadow-sm'
                  : 'border border-line bg-surface-primary text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  active ? 'bg-accent-yellow text-ink-primary' : 'bg-surface-secondary text-ink-primary'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter & Sort Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-surface-primary p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search order ID, customer, email, tracking..."
            aria-label="Search orders"
            className="w-full rounded-xl border border-line bg-surface-secondary py-2 pl-9 pr-3 text-xs outline-none focus:border-ink-primary"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            if (!e.target.value) setRefundFilter('');
            setPage(1);
          }}
          aria-label="Filter by order status"
          className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none focus:border-ink-primary"
        >
          <option value="">All Order Statuses</option>
          <option value="pending_payment,confirmed,processing">pending fulfillment</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => {
            setPaymentFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by payment status"
          className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none focus:border-ink-primary"
        >
          <option value="">All Payment Statuses</option>
          <option value="failed,pending">failed or pending</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          aria-label="Sort orders"
          className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs outline-none focus:border-ink-primary"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="highest">Order Value: High to Low</option>
          <option value="lowest">Order Value: Low to High</option>
        </select>
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="w-1/2 rounded-xl border border-line bg-surface-secondary px-2 py-2 text-xs outline-none"
          />
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="w-1/2 rounded-xl border border-line bg-surface-secondary px-2 py-2 text-xs outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Orders List Table (Desktop) + Cards (Mobile) */}
      {loading ? (
        <AdminTableSkeleton rows={6} />
      ) : orders.length === 0 ? (
        <AdminEmptyState
          icon={ShoppingBag}
          title="No orders match the current view"
          description="Try clearing search/status filters or check back when customers place orders."
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface-primary shadow-sm md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface-secondary text-[11px] uppercase text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-center">Items</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((row) => {
                  const unitCount = (row.items || []).reduce(
                    (sum, item) => sum + Number(item.quantity || 1),
                    0
                  );
                  return (
                    <tr key={row.orderNumber} className="hover:bg-surface-secondary/50">
                      <td className="px-4 py-3 font-mono font-bold text-ink-primary">
                        {row.orderNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-primary">
                          {row.customer?.name || row.deliveryAddress?.fullName}
                        </p>
                        <p className="text-[11px] text-ink-secondary">
                          {row.customer?.email || row.deliveryAddress?.phone || '—'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                        {formatDateShort(row.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-ink-primary">
                        {unitCount}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-bold text-ink-primary">
                        {formatInr(row.pricing?.totalAmountInr)}
                      </td>
                      <td className="px-4 py-3 uppercase text-ink-secondary">
                        {row.paymentMethod || 'razorpay'}
                      </td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={row.paymentStatus} />
                      </td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={row.orderStatus} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openOrder(row.orderNumber)}
                          className="inline-flex items-center gap-1 rounded-lg bg-accent-yellow px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-[#CA9A06]"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="space-y-3 md:hidden">
            {orders.map((row) => {
              const unitCount = (row.items || []).reduce(
                (sum, item) => sum + Number(item.quantity || 1),
                0
              );
              return (
                <div
                  key={row.orderNumber}
                  className="rounded-2xl border border-line bg-surface-primary p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-ink-primary">
                        {row.orderNumber}
                      </p>
                      <p className="text-sm font-semibold text-ink-primary">
                        {row.customer?.name || row.deliveryAddress?.fullName}
                      </p>
                      <p className="text-xs text-ink-secondary">
                        {row.customer?.email || row.deliveryAddress?.phone}
                      </p>
                    </div>
                    <AdminStatusBadge status={row.orderStatus} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs">
                    <span>
                      {unitCount} item(s) ·{' '}
                      <strong className="text-ink-primary">
                        {formatInr(row.pricing?.totalAmountInr)}
                      </strong>
                    </span>
                    <AdminStatusBadge status={row.paymentStatus} />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[11px] text-ink-secondary">
                      {formatDateShort(row.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openOrder(row.orderNumber)}
                      className="inline-flex items-center gap-1 rounded-lg bg-accent-yellow px-3 py-1.5 text-xs font-bold text-ink-primary"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      View Details
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-primary px-4 py-3 text-xs">
            <span className="text-ink-secondary">
              Showing page <strong className="text-ink-primary">{meta.page}</strong> of{' '}
              <strong className="text-ink-primary">{meta.totalPages}</strong> ({meta.total} orders)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold text-ink-primary disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 font-bold text-ink-primary disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Order Detail Drawer / Modal */}
      {(detailLoading || ord) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Order Details"
        >
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-line bg-surface-primary p-5 shadow-xl sm:p-6">
            {detailLoading && !ord ? (
              <AdminTableSkeleton rows={6} />
            ) : (
              <>
                {/* Modal Top Bar */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink-secondary">
                        ORDER #{ord.orderNumber}
                      </span>
                      <AdminStatusBadge status={ord.orderStatus} />
                      <AdminStatusBadge status={ord.paymentStatus} />
                    </div>
                    <h2 className="mt-1 font-heading text-xl font-bold text-ink-primary">
                      {ord.customer?.name || ord.deliveryAddress?.fullName}
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Placed on {formatDateShort(ord.createdAt)} ·{' '}
                      {ord.customer?.email || 'No email'} ·{' '}
                      {ord.customer?.phone || ord.deliveryAddress?.phone || 'No phone'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openPrintDocument(ord, 'invoice')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-surface-secondary"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => openPrintDocument(ord, 'packing')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-surface-secondary"
                    >
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      Packing Slip
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDetail(null)}
                      aria-label="Close order details"
                      className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-secondary"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {/* Workflow Progress Pill Strip */}
                <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface-secondary/70 p-3">
                  {STATUS_WORKFLOW_STEPS.map((st, idx) => {
                    const active = ord.orderStatus === st.key;
                    return (
                      <div key={st.key} className="flex items-center gap-2 text-xs">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            active
                              ? 'bg-accent-yellow text-ink-primary'
                              : 'bg-surface-primary text-ink-secondary'
                          }`}
                        >
                          {st.label}
                        </span>
                        {idx < STATUS_WORKFLOW_STEPS.length - 1 && (
                          <span className="text-ink-secondary">→</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Customer, Shipping & Billing Addresses + Payment Summary */}
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-line bg-surface-secondary p-4 text-xs">
                    <p className="font-bold uppercase tracking-wider text-ink-secondary">
                      Shipping Address
                    </p>
                    <p className="mt-1.5 font-semibold text-ink-primary">
                      {ord.deliveryAddress?.fullName} · {ord.deliveryAddress?.phone}
                    </p>
                    <p className="mt-0.5 text-ink-secondary">
                      {ord.deliveryAddress?.street}
                      {ord.deliveryAddress?.landmark ? `, ${ord.deliveryAddress.landmark}` : ''}
                      <br />
                      {ord.deliveryAddress?.city}, {ord.deliveryAddress?.state} -{' '}
                      {ord.deliveryAddress?.pincode}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-line bg-surface-secondary p-4 text-xs">
                    <p className="font-bold uppercase tracking-wider text-ink-secondary">
                      Billing Address
                    </p>
                    {ord.billingAddress ? (
                      <>
                        <p className="mt-1.5 font-semibold text-ink-primary">
                          {ord.billingAddress.fullName} · {ord.billingAddress.phone}
                        </p>
                        <p className="mt-0.5 text-ink-secondary">
                          {ord.billingAddress.street}, {ord.billingAddress.city},{' '}
                          {ord.billingAddress.state} - {ord.billingAddress.pincode}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="mt-1.5 font-semibold text-ink-primary">
                          Same as shipping address
                        </p>
                        <p className="mt-0.5 text-ink-secondary">
                          {ord.deliveryAddress?.fullName} · {ord.deliveryAddress?.city},{' '}
                          {ord.deliveryAddress?.state}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="rounded-2xl border border-line bg-surface-secondary p-4 text-xs">
                    <p className="font-bold uppercase tracking-wider text-ink-secondary">
                      Razorpay Payment &amp; Refund
                    </p>
                    <p className="mt-1.5 font-semibold text-ink-primary">
                      Method: {(ord.paymentMethod || 'razorpay').toUpperCase()} (
                      {selectedDetail.gatewayMode || 'test'})
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-secondary">
                      RZP Payment: {ord.razorpayPaymentId || 'Not captured'}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5">
                      <span>Refund:</span>
                      <AdminStatusBadge
                        status={ord.cancellationInfo?.refundStatus || 'not_applicable'}
                      />
                    </p>
                    {ord.cancellationInfo?.refundId && (
                      <p className="mt-1 font-mono text-[11px] text-ink-secondary">
                        Refund ID: {ord.cancellationInfo.refundId}
                      </p>
                    )}
                  </div>
                </div>

                {/* Purchased Items with Product Images & Price Breakdown */}
                <div className="mt-4 rounded-2xl border border-line p-4">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    Purchased Items ({(ord.items || []).length} SKUs)
                  </p>
                  <div className="divide-y divide-line text-xs">
                    {(ord.items || []).map((item, idx) => (
                      <div key={`${item.sku}-${idx}`} className="flex items-center gap-3 py-2.5">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-secondary">
                          <ProductImage
                            src={item.imageUrl}
                            alt={item.productName}
                            compact
                            showFrame={false}
                            preset="thumbnail"
                            className="h-full w-full"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink-primary">
                            {item.productName}
                          </p>
                          <p className="text-[11px] text-ink-secondary">
                            {item.flavour} · {item.sizeLabel} · SKU:{' '}
                            <span className="font-mono font-semibold text-ink-primary">
                              {item.sku}
                            </span>
                          </p>
                          <p className="text-[11px] text-ink-secondary">
                            Qty {item.quantity} × {formatInr(item.unitPriceInr)}
                          </p>
                        </div>
                        <span className="shrink-0 font-bold text-ink-primary">
                          {formatInr(item.lineSubtotalInr)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 grid gap-1 border-t border-line pt-3 text-xs sm:ml-auto sm:max-w-xs">
                    <div className="flex justify-between text-ink-secondary">
                      <span>Subtotal</span>
                      <span>{formatInr(ord.pricing?.subtotalInr)}</span>
                    </div>
                    <div className="flex justify-between text-ink-secondary">
                      <span>Discount</span>
                      <span>-{formatInr(ord.pricing?.discountTotalInr || 0)}</span>
                    </div>
                    <div className="flex justify-between text-ink-secondary">
                      <span>Shipping Charges</span>
                      <span>{formatInr(ord.pricing?.shippingChargeInr || 0)}</span>
                    </div>
                    <div className="flex justify-between text-ink-secondary">
                      <span>GST / Tax</span>
                      <span>
                        {ord.pricing?.taxConfigured
                          ? formatInr(ord.pricing?.taxAmountInr)
                          : 'Included / None'}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-line pt-1.5 font-heading text-sm font-bold text-ink-primary">
                      <span>Grand Total</span>
                      <span>{formatInr(ord.pricing?.totalAmountInr)}</span>
                    </div>
                  </div>
                </div>

                {/* Action Panels: Status Transition + Shipping */}
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {/* Order Status Transition Form */}
                  <form
                    onSubmit={handleStatusSubmit}
                    className="space-y-3 rounded-2xl border border-accent-yellowSoft bg-accent-yellowLight/35 p-4"
                  >
                    <p className="font-heading text-sm font-bold text-ink-primary">
                      1. Order Status Workflow
                    </p>
                    <div>
                      <label className="text-[11px] font-bold uppercase text-ink-secondary">
                        Permitted Next Status
                      </label>
                      <select
                        value={statusForm.orderStatus}
                        onChange={(e) =>
                          setStatusForm((f) => ({ ...f, orderStatus: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs"
                      >
                        {statusSelectChoices.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                      {allowedNextStatuses.length === 0 && (
                        <p className="mt-1 text-[11px] text-ink-secondary">
                          This order is in a terminal state; no further status changes are permitted.
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase text-ink-secondary">
                        Reason / Timeline Note *
                      </label>
                      <input
                        type="text"
                        required
                        value={statusForm.reason}
                        onChange={(e) => setStatusForm((f) => ({ ...f, reason: e.target.value }))}
                        placeholder="e.g. Order packed & verified at warehouse"
                        className="mt-1 w-full rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full rounded-xl bg-surface-dark py-2 text-xs font-bold text-accent-yellow hover:bg-ink-primary disabled:opacity-50"
                    >
                      {saving ? 'Updating...' : 'Save Status Update'}
                    </button>
                  </form>

                  {/* Shipping & Tracking Form */}
                  <form
                    onSubmit={handleShippingSubmit}
                    className="space-y-3 rounded-2xl border border-line bg-surface-secondary/70 p-4"
                  >
                    <p className="font-heading text-sm font-bold text-ink-primary">
                      2. Shipping &amp; Courier Tracking
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold uppercase text-ink-secondary">
                          Courier *
                        </label>
                        <input
                          type="text"
                          required
                          value={shippingForm.carrier}
                          onChange={(e) =>
                            setShippingForm((f) => ({ ...f, carrier: e.target.value }))
                          }
                          placeholder="Delhivery / BlueDart"
                          className="mt-1 w-full rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase text-ink-secondary">
                          Tracking Number *
                        </label>
                        <input
                          type="text"
                          required
                          value={shippingForm.trackingNumber}
                          onChange={(e) =>
                            setShippingForm((f) => ({ ...f, trackingNumber: e.target.value }))
                          }
                          placeholder="AWB ID"
                          className="mt-1 w-full rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase text-ink-secondary">
                        Tracking URL (optional)
                      </label>
                      <input
                        type="url"
                        value={shippingForm.trackingUrl}
                        onChange={(e) =>
                          setShippingForm((f) => ({ ...f, trackingUrl: e.target.value }))
                        }
                        placeholder="https://courier.example/track/..."
                        className="mt-1 w-full rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-primary">
                        <input
                          type="checkbox"
                          checked={shippingForm.updateStatusToShipped}
                          onChange={(e) =>
                            setShippingForm((f) => ({
                              ...f,
                              updateStatusToShipped: e.target.checked,
                            }))
                          }
                          className="rounded border-line"
                        />
                        Mark order as Shipped
                      </label>
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded-xl bg-accent-yellow px-4 py-2 text-xs font-bold text-ink-primary hover:bg-[#CA9A06] disabled:opacity-50"
                      >
                        Save Tracking
                      </button>
                    </div>
                  </form>
                </div>

                {/* Cancellation, Return Decisions & Razorpay Test Refund */}
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {/* Cancellation / Return Review Panel */}
                  <div className="space-y-3 rounded-2xl border border-line bg-surface-primary p-4">
                    <p className="font-heading text-sm font-bold text-ink-primary">
                      3. Cancellation &amp; Return Decisions
                    </p>
                    {ord.cancellationInfo?.reason && (
                      <div className="rounded-xl bg-red-50 p-2.5 text-xs text-red-800">
                        <strong>Cancellation Reason:</strong> {ord.cancellationInfo.reason}
                      </div>
                    )}
                    {ord.returnInfo?.reason && (
                      <div className="rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900">
                        <strong>Return Reason ({ord.returnInfo.status}):</strong>{' '}
                        {ord.returnInfo.reason}
                      </div>
                    )}
                    <input
                      type="text"
                      value={decisionNote}
                      onChange={(e) => setDecisionNote(e.target.value)}
                      placeholder="Decision notes visible in audit & customer timeline..."
                      className="w-full rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      {['pending_payment', 'confirmed', 'processing', 'packed'].includes(
                        ord.orderStatus
                      ) && (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleCancellationDecision('approve')}
                            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                          >
                            Approve Cancellation
                          </button>
                          {ord.cancellationInfo?.requestStatus === 'requested' && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleCancellationDecision('reject')}
                              className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-surface-secondary"
                            >
                              Reject Cancellation
                            </button>
                          )}
                        </>
                      )}

                      {['return_requested', 'return_approved'].includes(ord.orderStatus) && (
                        <>
                          {ord.orderStatus === 'return_requested' && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleReturnDecision('approve')}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                            >
                              Approve Return
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleReturnDecision('complete')}
                            className="rounded-lg bg-surface-dark px-3 py-1.5 text-xs font-bold text-accent-yellow hover:bg-ink-primary"
                          >
                            Mark Returned &amp; Restock
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleReturnDecision('reject')}
                            className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
                          >
                            Reject Return
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Razorpay Test-Mode Refund Panel */}
                  <div className="space-y-3 rounded-2xl border border-line bg-surface-primary p-4">
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-1.5 font-heading text-sm font-bold text-ink-primary">
                        <CreditCard className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                        4. Razorpay Refund ({selectedDetail.gatewayMode || 'test'} mode)
                      </p>
                      <AdminStatusBadge
                        status={ord.cancellationInfo?.refundStatus || 'not_applicable'}
                      />
                    </div>

                    {!selectedDetail.gatewayConfigured && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Razorpay test keys are not configured on the server. Gateway refunds
                          require valid `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min="1"
                        max={ord.pricing?.totalAmountInr || 0}
                        value={refundAmount}
                        onChange={(e) => setRefundAmount(e.target.value)}
                        aria-label="Refund amount in INR"
                        className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs"
                      />
                      <input
                        type="text"
                        value={refundNote}
                        onChange={(e) => setRefundNote(e.target.value)}
                        placeholder="Refund note"
                        className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-xs"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={
                        saving ||
                        !selectedDetail.gatewayConfigured ||
                        ord.paymentStatus !== 'paid' ||
                        !ord.razorpayPaymentId ||
                        !['cancelled', 'returned', 'return_approved'].includes(ord.orderStatus) ||
                        ['refunded', 'initiated'].includes(ord.cancellationInfo?.refundStatus)
                      }
                      onClick={handleRazorpayRefund}
                      className="w-full rounded-xl bg-accent-yellow py-2 text-xs font-bold text-ink-primary hover:bg-[#CA9A06] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Initiate Razorpay Test Refund
                    </button>

                    {(ord.cancellationInfo?.refundHistory || []).length > 0 && (
                      <div className="space-y-1 border-t border-line pt-2 text-[11px] text-ink-secondary">
                        <p className="font-bold text-ink-primary">Refund History</p>
                        {ord.cancellationInfo.refundHistory.map((rf, idx) => (
                          <p key={idx}>
                            {rf.refundId || 'N/A'} · {formatInr(rf.amountInr)} · {rf.status} (
                            {formatDateShort(rf.timestamp)})
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Order Audit & Customer Timeline History */}
                <div className="mt-4 rounded-2xl border border-line p-4">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    Audit &amp; Customer Order Timeline
                  </p>
                  <div className="space-y-2 text-xs">
                    {(ord.statusHistory || []).map((evt, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-secondary/70 px-3 py-2"
                      >
                        <div>
                          <span className="font-bold uppercase text-ink-primary">
                            {evt.status?.replace(/_/g, ' ')}
                          </span>
                          {evt.note && <span className="ml-2 text-ink-secondary">— {evt.note}</span>}
                          {evt.adminActor?.name && (
                            <span className="ml-2 text-[11px] font-semibold text-[#B45309]">
                              by {evt.adminActor.name} ({evt.adminActor.role})
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-ink-secondary">
                          {new Date(evt.timestamp).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
