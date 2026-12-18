import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Ban,
  Check,
  CreditCard,
  Download,
  ExternalLink,
  RotateCcw,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useStore } from '@/hooks/useStore';
import {
  buyAgainOrder,
  cancelCustomerOrder,
  fetchCustomerOrderByNumber,
  fetchOrderInvoice,
  requestCustomerReturn,
} from '@/services/checkoutService';
import OrderStatusTimeline from '@/components/account/OrderStatusTimeline';
import ProductImage from '@/components/common/ProductImage';
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Card,
  Modal,
  SkeletonBox,
  Textarea,
} from '@/components/ui';
import { formatInr } from '@/utils/formatters';
import { downloadOrderInvoiceHtml } from '@/utils/invoiceDownload';
import { getOrderStatusMeta } from '@/utils/orderStatus';

export default function OrderDetailsPage() {
  const { orderNumber } = useParams();
  const { replaceCartFromServer } = useStore();

  const [order, setOrder] = useState(null);
  const [eligibility, setEligibility] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [actionFeedback, setActionFeedback] = useState(null);
  const [buyingAgain, setBuyingAgain] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const [returnOpen, setReturnOpen] = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [requestingReturn, setRequestingReturn] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchCustomerOrderByNumber(orderNumber);
      setOrder(data.order);
      setEligibility(data.eligibility || {});
    } catch (err) {
      setError(err?.message || 'Unable to load order details.');
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleDownloadInvoice = async () => {
    if (downloadingInvoice) return;
    setDownloadingInvoice(true);
    setActionFeedback(null);
    try {
      const invoice = await fetchOrderInvoice(orderNumber);
      downloadOrderInvoiceHtml(invoice);
      setActionFeedback({
        type: 'success',
        message: `Downloaded invoice ${invoice.invoiceNumber}.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Unable to download order invoice.',
      });
    } finally {
      setDownloadingInvoice(false);
    }
  };

  const handleBuyAgain = async () => {
    if (buyingAgain) return;
    setBuyingAgain(true);
    setActionFeedback(null);
    try {
      const res = await buyAgainOrder(orderNumber);
      if (res?.cart?.items) {
        replaceCartFromServer(res.cart.items);
      }
      const unavail = res?.unavailableItems || [];
      setActionFeedback({
        type: res.addedCount > 0 ? 'success' : 'warning',
        message:
          unavail.length > 0
            ? `${res.message} Unavailable: ${unavail.map((u) => u.productName).join(', ')}.`
            : res.message,
        showCartLink: res.addedCount > 0,
      });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err?.message || 'Unable to add order items back into cart.',
      });
    } finally {
      setBuyingAgain(false);
    }
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (cancelling) return;
    setCancelling(true);
    setActionFeedback(null);
    try {
      const res = await cancelCustomerOrder(orderNumber, cancelReason.trim());
      setOrder(res.order);
      setEligibility(res.eligibility || {});
      setCancelOpen(false);
      setCancelReason('');
      setActionFeedback({ type: 'info', message: res.message });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err?.errors?.[0]?.message || err?.message || 'Unable to cancel order.',
      });
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmReturn = async (e) => {
    e.preventDefault();
    if (requestingReturn) return;
    setRequestingReturn(true);
    setActionFeedback(null);
    try {
      const res = await requestCustomerReturn(orderNumber, returnReason.trim());
      setOrder(res.order);
      setEligibility(res.eligibility || {});
      setReturnOpen(false);
      setReturnReason('');
      setActionFeedback({ type: 'success', message: res.message });
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err?.errors?.[0]?.message || err?.message || 'Unable to submit return request.',
      });
    } finally {
      setRequestingReturn(false);
    }
  };

  const statusMeta = getOrderStatusMeta(order?.orderStatus);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'My Account', to: '/account' },
          { label: 'My Orders', to: '/account/orders' },
          { label: `#${orderNumber}` },
        ]}
        className="mb-4"
      />

      {error ? (
        <Alert variant="error" title="Order lookup failed" className="mt-6">
          <p>{error}</p>
          <Button to="/account/orders" variant="secondary" size="sm" className="mt-3">
            Back to Order History
          </Button>
        </Alert>
      ) : loading ? (
        <div className="mt-6 space-y-6">
          <SkeletonBox className="h-24 rounded-2xl" />
          <div className="grid gap-6 lg:grid-cols-12">
            <SkeletonBox className="h-80 rounded-2xl lg:col-span-7" />
            <SkeletonBox className="h-80 rounded-2xl lg:col-span-5" />
          </div>
        </div>
      ) : order ? (
        <>
          {/* Header & Customer Action Controls */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-heading text-3xl font-bold text-ink-primary">
                  Order #{order.orderNumber}
                </h1>
                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                <Badge variant={order.paymentStatus === 'paid' ? 'yellow' : 'neutral'}>
                  Payment: {order.paymentStatus}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-ink-secondary">
                Placed on {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={downloadingInvoice}
                onClick={handleDownloadInvoice}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {downloadingInvoice ? 'Preparing Invoice...' : 'Download Invoice'}
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={buyingAgain || !eligibility.canBuyAgain}
                onClick={handleBuyAgain}
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                {buyingAgain ? 'Adding...' : 'Buy Again'}
              </Button>

              {eligibility.canCancel && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCancelOpen(true)}
                  className="text-red-700 hover:bg-red-50 hover:text-red-800"
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel Order
                </Button>
              )}

              {eligibility.canRequestReturn && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setReturnOpen(true)}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Request Return
                </Button>
              )}
            </div>
          </div>

          {actionFeedback && (
            <Alert variant={actionFeedback.type} className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  {actionFeedback.type === 'success' && (
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {actionFeedback.message}
                </span>
                {actionFeedback.showCartLink && (
                  <Link to="/cart" className="font-bold underline hover:text-[#B45309]">
                    View Cart →
                  </Link>
                )}
              </div>
            </Alert>
          )}

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            {/* Left Column: Items, Timeline & Tracking */}
            <div className="space-y-6 lg:col-span-7">
              <Card className="p-6">
                <h2 className="font-heading text-base font-bold text-ink-primary">
                  Purchased Items ({order.items?.length || 0})
                </h2>

                <ul className="mt-4 divide-y divide-line">
                  {(order.items || []).map((item) => (
                    <li
                      key={`${item.productSlug}-${item.sku}`}
                      className="flex items-center gap-4 py-3.5"
                    >
                      <Link to={`/products/${item.productSlug}`} className="w-16 shrink-0">
                        <ProductImage
                          src={item.imageUrl}
                          alt={item.productName}
                          preset="thumb"
                          compact
                          tone="light"
                          width={128}
                          height={128}
                          className="p-1"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                          {item.brandName}
                        </p>
                        <Link
                          to={`/products/${item.productSlug}`}
                          className="font-heading text-sm font-bold text-ink-primary hover:text-[#B45309]"
                        >
                          {item.productName}
                        </Link>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          {item.flavour} · {item.sizeLabel} · SKU{' '}
                          <span className="font-mono">{item.sku}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          {formatInr(item.unitPriceInr)} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-heading text-sm font-bold text-ink-primary">
                        {formatInr(item.lineSubtotalInr)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-6">
                <h2 className="mb-4 font-heading text-base font-bold text-ink-primary">
                  Order Timeline
                </h2>
                <OrderStatusTimeline order={order} />
              </Card>

              <Card tone="muted" className="p-5">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-ink-primary" aria-hidden="true" />
                  <h2 className="font-heading text-sm font-bold text-ink-primary">
                    Shipment Tracking
                  </h2>
                </div>
                {order.trackingInfo?.trackingNumber ? (
                  <div className="mt-2 space-y-1 text-xs text-ink-secondary">
                    <p>
                      Carrier:{' '}
                      <strong className="text-ink-primary">
                        {order.trackingInfo.carrier || 'Courier'}
                      </strong>
                    </p>
                    <p>
                      Tracking Number:{' '}
                      <strong className="font-mono text-ink-primary">
                        {order.trackingInfo.trackingNumber}
                      </strong>
                    </p>
                    {order.trackingInfo.trackingUrl && (
                      <a
                        href={order.trackingInfo.trackingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 font-bold text-ink-primary underline"
                      >
                        Track Shipment
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-ink-secondary">
                    Tracking details are not yet assigned. Carrier information appears here once a
                    real courier shipment is dispatched.
                  </p>
                )}
              </Card>
            </div>

            {/* Right Column: Price Breakdown, Payment Info & Address */}
            <div className="space-y-6 lg:col-span-5">
              <Card tone="muted" className="p-6 space-y-4">
                <h2 className="font-heading text-base font-bold text-ink-primary">
                  Price Breakdown
                </h2>

                <div className="space-y-2 border-b border-line pb-4 text-sm">
                  <div className="flex justify-between text-ink-secondary">
                    <span>MRP Total</span>
                    <span>{formatInr(order.pricing?.mrpTotalInr || order.pricing?.subtotalInr)}</span>
                  </div>
                  {order.pricing?.discountTotalInr > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discounts</span>
                      <span>− {formatInr(order.pricing.discountTotalInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-ink-secondary">
                    <span>Subtotal</span>
                    <span className="font-semibold text-ink-primary">
                      {formatInr(order.pricing?.subtotalInr)}
                    </span>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span>Shipping</span>
                    <span className="text-xs">
                      {order.pricing?.shippingConfigured
                        ? formatInr(order.pricing.shippingChargeInr)
                        : 'Pending rule config (₹0)'}
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="font-heading text-base font-bold text-ink-primary">
                    Final Total
                  </span>
                  <span className="font-heading text-2xl font-bold text-ink-primary">
                    {formatInr(order.pricing?.totalAmountInr)}
                  </span>
                </div>
              </Card>

              <Card className="p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
                  <h2 className="font-heading text-base font-bold text-ink-primary">
                    Payment Information
                  </h2>
                </div>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-ink-secondary">Method</dt>
                    <dd className="font-bold uppercase text-ink-primary">
                      {order.paymentMethod} ({order.gatewayMode})
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-secondary">Status</dt>
                    <dd className="font-bold capitalize text-ink-primary">{order.paymentStatus}</dd>
                  </div>
                  {order.razorpayOrderId && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-ink-secondary">Gateway Order ID</dt>
                      <dd className="truncate font-mono text-ink-primary">{order.razorpayOrderId}</dd>
                    </div>
                  )}
                  {order.razorpayPaymentId && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-ink-secondary">Payment ID</dt>
                      <dd className="truncate font-mono text-ink-primary">
                        {order.razorpayPaymentId}
                      </dd>
                    </div>
                  )}
                  {order.paidAt && (
                    <div className="flex justify-between">
                      <dt className="text-ink-secondary">Paid On</dt>
                      <dd className="font-medium text-ink-primary">
                        {new Date(order.paidAt).toLocaleString()}
                      </dd>
                    </div>
                  )}
                </dl>

                {order.cancellationInfo?.cancelledAt && (
                  <Alert variant="info" className="mt-2">
                    Cancelled on {new Date(order.cancellationInfo.cancelledAt).toLocaleString()}.{' '}
                    {order.cancellationInfo.refundStatus === 'pending_gateway_review' &&
                      'Any payment reversal requires confirmation from Razorpay.'}
                  </Alert>
                )}
              </Card>

              <Card className="p-6">
                <h2 className="font-heading text-base font-bold text-ink-primary">
                  Shipping Address Snapshot
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  <strong className="text-ink-primary">{order.deliveryAddress?.fullName}</strong>
                  <br />
                  {order.deliveryAddress?.street}
                  {order.deliveryAddress?.landmark ? `, ${order.deliveryAddress.landmark}` : ''}
                  <br />
                  {order.deliveryAddress?.city}, {order.deliveryAddress?.state} —{' '}
                  {order.deliveryAddress?.pincode}
                  <br />
                  Mobile: +91 {order.deliveryAddress?.phone}
                </p>
              </Card>

              {!eligibility.canCancel && !eligibility.canRequestReturn && (
                <p className="text-[11px] leading-relaxed text-ink-secondary">
                  {eligibility.cancelIneligibleReason} {eligibility.returnIneligibleReason}
                </p>
              )}
            </div>
          </div>

          {/* Cancel Order Modal */}
          <Modal
            open={cancelOpen}
            onClose={() => setCancelOpen(false)}
            title={`Cancel Order #${order.orderNumber}`}
            maxWidthClass="max-w-md"
          >
            <form onSubmit={handleConfirmCancel} className="mt-4 space-y-4">
              <p className="text-xs text-ink-secondary">
                Cancelled orders are final.
                {order.paymentStatus === 'paid' &&
                  ' Refunds for paid transactions are not marked processed until confirmed by Razorpay.'}
              </p>
              <Textarea
                required
                minLength={5}
                label="Reason for cancellation"
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Ordered incorrect pack size or flavour"
              />
              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setCancelOpen(false)}>
                  Keep Order
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={cancelling}
                  className="bg-red-600 text-white hover:bg-red-700"
                >
                  {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                </Button>
              </div>
            </form>
          </Modal>

          {/* Return Request Modal */}
          <Modal
            open={returnOpen}
            onClose={() => setReturnOpen(false)}
            title={`Request Return — #${order.orderNumber}`}
            maxWidthClass="max-w-md"
          >
            <form onSubmit={handleConfirmReturn} className="mt-4 space-y-4">
              <p className="text-xs text-ink-secondary">
                Returns require original sealed packaging and physical seal inspection.
              </p>
              <Textarea
                required
                minLength={5}
                label="Return reason & packaging condition"
                rows={3}
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Describe issue with delivered container (e.g. damaged seal on arrival)"
              />
              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setReturnOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={requestingReturn}>
                  {requestingReturn ? 'Submitting...' : 'Submit Return Request'}
                </Button>
              </div>
            </form>
          </Modal>
        </>
      ) : null}
    </div>
  );
}
