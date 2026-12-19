import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useStore } from '@/hooks/useStore';
import { useAuth } from '@/hooks/useAuth';
import {
  createCheckoutOrder,
  fetchCheckoutSummary,
  recordRazorpayFailure,
  validateCheckoutCoupon,
  verifyRazorpayPayment,
} from '@/services/checkoutService';
import { validateCartWithServer } from '@/services/cartService';
import { loadRazorpayCheckoutScript } from '@/utils/razorpayLoader';
import ProductImage from '@/components/common/ProductImage';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  SkeletonBox,
} from '@/components/ui';
import { formatInr } from '@/utils/formatters';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;

const CHECKOUT_STEPS = [
  { id: 1, label: 'Review Cart' },
  { id: 2, label: 'Delivery Address' },
  { id: 3, label: 'Summary & Payment' },
  { id: 4, label: 'Confirmation' },
];

const EMPTY_ADDRESS = {
  label: 'Home',
  fullName: '',
  phone: '',
  street: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
};

const createIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `ck-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

export default function CheckoutPage() {
  const { cart, cartSubtotal, clearCart, reconcileValidatedCart } = useStore();
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [step, setStep] = useState(1);
  const [loadingInit, setLoadingInit] = useState(true);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);
  const [saveNewAddress, setSaveNewAddress] = useState(true);

  const [validation, setValidation] = useState(null);
  const [storePricingConfig, setStorePricingConfig] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [gatewayInfo, setGatewayInfo] = useState({
    provider: 'razorpay',
    mode: 'test',
    configured: false,
  });

  const [idempotencyKey, setIdempotencyKey] = useState(() => createIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [paymentStatusState, setPaymentStatusState] = useState('idle'); // idle | creating | gateway | verifying | confirmed | pending_config | failed
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedResult, setConfirmedResult] = useState(null);

  const loadCheckoutData = useCallback(async () => {
    setLoadingInit(true);
    setErrorMsg('');
    try {
      const [summaryData, liveValidation] = await Promise.all([
        fetchCheckoutSummary(),
        cart.length > 0 ? validateCartWithServer(cart) : Promise.resolve(null),
      ]);

      const addresses = summaryData?.addresses || [];
      setSavedAddresses(addresses);
      if (addresses.length > 0) {
        const def = addresses.find((a) => a.isDefault) || addresses[0];
        setSelectedAddressId(String(def._id));
        setUseNewAddress(false);
      } else {
        setUseNewAddress(true);
      }

      if (summaryData?.paymentGateway) {
        setGatewayInfo(summaryData.paymentGateway);
      }
      if (summaryData?.storePricingConfig) {
        setStorePricingConfig(summaryData.storePricingConfig);
      }

      const authoritativeCart = liveValidation || summaryData?.cart;
      if (authoritativeCart) {
        setValidation(authoritativeCart);
        reconcileValidatedCart(authoritativeCart.items || []);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load checkout details right now.');
    } finally {
      setLoadingInit(false);
    }
    // Load initial checkout snapshot cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadCheckoutData();
  }, [loadCheckoutData]);

  const issues = validation?.issues || [];
  const summary = validation?.summary || {
    subtotalInr: cartSubtotal,
    mrpTotalInr: cartSubtotal,
    totalSavingsInr: 0,
    shippingConfigured: false,
    deliveryChargeInr: null,
    estimatedTotalInr: cartSubtotal,
    totalUnits: cart.reduce((sum, i) => sum + i.quantity, 0),
    canCheckout: cart.length > 0,
  };

  const selectedSavedAddress = savedAddresses.find(
    (a) => String(a._id) === String(selectedAddressId)
  );
  const activeDeliveryAddress = useNewAddress ? addressForm : selectedSavedAddress;

  const handleAddressContinue = (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!useNewAddress && !selectedSavedAddress) {
      setErrorMsg('Please select a saved delivery address or enter a new address.');
      return;
    }
    if (useNewAddress) {
      if (!/^[6-9]\d{9}$/.test(addressForm.phone.trim())) {
        setErrorMsg('Enter a valid 10-digit Indian mobile number.');
        return;
      }
      if (!/^\d{6}$/.test(addressForm.pincode.trim())) {
        setErrorMsg('Enter a valid 6-digit Indian PIN code.');
        return;
      }
    }
    setStep(3);
  };

  const handlePlaceOrder = async () => {
    if (submitting || cart.length === 0) return;
    setErrorMsg('');
    setSubmitting(true);
    setPaymentStatusState('creating');

    try {
      const payload = {
        paymentMethod: 'razorpay',
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
        idempotencyKey,
        items: cart.map((item) => ({
          productId: item.productId || item.productSlug,
          productSlug: item.productSlug,
          sku: item.sku,
          quantity: item.quantity,
        })),
        ...(!useNewAddress && selectedSavedAddress
          ? { addressId: String(selectedSavedAddress._id) }
          : { address: addressForm, saveAddress: saveNewAddress }),
      };

      const orderResponse = await createCheckoutOrder(payload);

      if (!orderResponse.gatewayConfigured || !orderResponse.razorpayOrder) {
        setConfirmedResult({
          order: orderResponse.order,
          gatewayConfigured: false,
          emailServiceConfigured: false,
          confirmationEmailSent: false,
          message: orderResponse.message,
        });
        setPaymentStatusState('pending_config');
        setStep(4);
        setSubmitting(false);
        return;
      }

      setPaymentStatusState('gateway');
      const scriptReady = await loadRazorpayCheckoutScript();
      if (!scriptReady || !window.Razorpay) {
        setErrorMsg('Unable to load Razorpay Checkout SDK. Check your connection and retry.');
        setPaymentStatusState('failed');
        setSubmitting(false);
        return;
      }

      const rzpOrder = orderResponse.razorpayOrder;
      const createdOrder = orderResponse.order;

      const rzp = new window.Razorpay({
        key: rzpOrder.keyId,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency || 'INR',
        name: 'Aurea Nutrition',
        description: `Order ${createdOrder.orderNumber} (Test Mode)`,
        order_id: rzpOrder.id,
        prefill: {
          name: createdOrder.deliveryAddress?.fullName || user?.name || '',
          email: user?.email || '',
          contact: createdOrder.deliveryAddress?.phone || user?.phone || '',
        },
        theme: { color: '#EAB308' },
        handler: async (paymentResp) => {
          setPaymentStatusState('verifying');
          try {
            const verified = await verifyRazorpayPayment({
              orderNumber: createdOrder.orderNumber,
              razorpay_order_id: paymentResp.razorpay_order_id,
              razorpay_payment_id: paymentResp.razorpay_payment_id,
              razorpay_signature: paymentResp.razorpay_signature,
            });
            clearCart();
            setConfirmedResult({
              order: verified.order,
              gatewayConfigured: true,
              emailServiceConfigured: verified.emailServiceConfigured,
              confirmationEmailSent: verified.confirmationEmailSent,
            });
            setPaymentStatusState('confirmed');
            setStep(4);
          } catch (verifyErr) {
            setErrorMsg(verifyErr?.message || 'Payment verification failed on server.');
            setPaymentStatusState('failed');
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: async () => {
            await recordRazorpayFailure({
              orderNumber: createdOrder.orderNumber,
              reason: 'Customer closed the Razorpay checkout window before completing payment.',
            }).catch(() => {});
            setErrorMsg('Payment was cancelled before completion. Your cart remains intact.');
            setPaymentStatusState('failed');
            setIdempotencyKey(createIdempotencyKey());
            setSubmitting(false);
          },
        },
      });

      rzp.on('payment.failed', async (failEvent) => {
        const desc = failEvent?.error?.description || 'Gateway rejected test payment.';
        await recordRazorpayFailure({
          orderNumber: createdOrder.orderNumber,
          reason: desc,
        }).catch(() => {});
        setErrorMsg(`Payment failed: ${desc}`);
        setPaymentStatusState('failed');
        setIdempotencyKey(createIdempotencyKey());
        setSubmitting(false);
      });

      rzp.open();
    } catch (err) {
      const firstIssue = err?.errors?.[0]?.message;
      setErrorMsg(firstIssue || err?.message || 'Could not initiate checkout order.');
      setPaymentStatusState('failed');
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <SkeletonBox className="h-10 w-64" />
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <SkeletonBox className="h-80 rounded-2xl lg:col-span-7" />
          <SkeletonBox className="h-80 rounded-2xl lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (cart.length === 0 && step !== 4) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty."
          description="Add genuine supplements to your bag before starting checkout."
          actionLabel="Browse Supplements"
          actionTo="/shop"
        />
      </div>
    );
  }

  const finalOrder = confirmedResult?.order;

  const discountedSubtotal = Math.max(
    0,
    Number(summary.subtotalInr || 0) - Number(appliedCoupon?.discountInr || 0)
  );
  const shippingConfigured = Boolean(storePricingConfig?.shippingConfigured);
  const freeThreshold = Number(storePricingConfig?.freeShippingThresholdInr || 0);
  const shippingCharge =
    shippingConfigured &&
    discountedSubtotal > 0 &&
    (freeThreshold === 0 || discountedSubtotal < freeThreshold)
      ? Number(storePricingConfig?.shippingChargeInr || 0)
      : 0;
  const gstRate = Number(storePricingConfig?.gstRatePercent ?? 0);
  const gstIncluded = storePricingConfig?.gstIncludedInPrice !== false;
  const taxCharge = gstRate > 0 && !gstIncluded ? Math.round((discountedSubtotal * gstRate) / 100) : 0;
  const payableTotal = discountedSubtotal + shippingCharge + taxCharge;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Badge variant="soft">Secure Checkout</Badge>
      <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
        Checkout &amp; Payment
      </h1>

      {/* Progress Stepper */}
      <nav aria-label="Checkout progress" className="mt-6">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CHECKOUT_STEPS.map((item) => {
            const active = item.id === step;
            const completed = item.id < step || (step === 4 && item.id === 4 && paymentStatusState === 'confirmed');
            return (
              <li
                key={item.id}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors',
                  active
                    ? 'border-accent-yellow bg-accent-yellowLight text-ink-primary'
                    : completed
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-line bg-surface-secondary text-ink-secondary'
                )}
              >
                <span
                  className={cn(
                    'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                    active
                      ? 'bg-accent-yellow text-ink-primary'
                      : completed
                        ? 'bg-emerald-600 text-white'
                        : 'bg-line text-ink-secondary'
                  )}
                >
                  {completed ? <Check className="h-3 w-3" aria-hidden="true" /> : item.id}
                </span>
                <span className="truncate">{item.label}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      {errorMsg && (
        <Alert variant="error" title="Checkout Notice" className="mt-6">
          {errorMsg}
        </Alert>
      )}

      {issues.length > 0 && step !== 4 && (
        <Alert variant="warning" title="Stock or availability change" className="mt-6">
          <p>{issues[0].message}</p>
          <Link to="/cart" className="mt-2 inline-block font-bold underline">
            Return to Cart to Update →
          </Link>
        </Alert>
      )}

      {/* Step 4: Order Confirmation or Pending Gateway Setup */}
      {step === 4 && finalOrder ? (
        <MotionDiv
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-8 space-y-6"
        >
          {paymentStatusState === 'confirmed' ? (
            <Alert variant="success" title={`Order Confirmed — #${finalOrder.orderNumber}`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Payment verified securely via Razorpay Test Mode.
                  {confirmedResult?.confirmationEmailSent
                    ? ' A confirmation email has been dispatched.'
                    : ' Order confirmation email skipped because SMTP credentials are not configured.'}
                </span>
              </div>
            </Alert>
          ) : (
            <Alert
              variant="warning"
              title={`Order Saved as Pending Payment (#${finalOrder.orderNumber}) — Gateway Configuration Required`}
            >
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {confirmedResult?.message ||
                    'Razorpay test-mode credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not set on the server. Payment has NOT been simulated or marked paid.'}
                </span>
              </div>
            </Alert>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="p-6 lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-ink-secondary">Order Number</p>
                  <p className="font-heading text-xl font-bold text-ink-primary">
                    #{finalOrder.orderNumber}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Badge variant={finalOrder.paymentStatus === 'paid' ? 'yellow' : 'neutral'}>
                    Payment: {finalOrder.paymentStatus}
                  </Badge>
                  <Badge variant="soft">Order: {finalOrder.orderStatus.replace('_', ' ')}</Badge>
                </div>
              </div>

              <div>
                <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-ink-primary">
                  Purchased Items Snapshot
                </h2>
                <ul className="mt-3 divide-y divide-line">
                  {(finalOrder.items || []).map((item) => (
                    <li key={`${item.productSlug}-${item.sku}`} className="flex items-center gap-3 py-3">
                      <div className="w-14 shrink-0">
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
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-heading text-sm font-bold text-ink-primary">
                          {item.productName}
                        </p>
                        <p className="text-xs text-ink-secondary">
                          {item.flavour} · {item.sizeLabel} · Qty {item.quantity}
                        </p>
                      </div>
                      <span className="font-heading text-sm font-bold text-ink-primary">
                        {formatInr(item.lineSubtotalInr)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>

            <Card tone="muted" className="p-6 lg:col-span-5 space-y-5">
              <div>
                <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-ink-primary">
                  Delivery Address Snapshot
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  <strong className="text-ink-primary">{finalOrder.deliveryAddress?.fullName}</strong>
                  <br />
                  {finalOrder.deliveryAddress?.street}
                  {finalOrder.deliveryAddress?.landmark ? `, ${finalOrder.deliveryAddress.landmark}` : ''}
                  <br />
                  {finalOrder.deliveryAddress?.city}, {finalOrder.deliveryAddress?.state} —{' '}
                  {finalOrder.deliveryAddress?.pincode}
                  <br />
                  Mobile: +91 {finalOrder.deliveryAddress?.phone}
                </p>
              </div>

              <div className="border-t border-line pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-ink-secondary">
                  <span>Subtotal</span>
                  <span className="font-bold text-ink-primary">
                    {formatInr(finalOrder.pricing?.subtotalInr)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-ink-primary">
                  <span>Final Total</span>
                  <span className="font-heading text-xl">
                    {formatInr(finalOrder.pricing?.totalAmountInr)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <Button
                  to={`/account/orders/${finalOrder.orderNumber}`}
                  variant="primary"
                  size="lg"
                  className="w-full"
                >
                  View Order Details →
                </Button>
                <Button to="/shop" variant="outline" size="md" className="w-full">
                  Continue Shopping
                </Button>
              </div>
            </Card>
          </div>
        </MotionDiv>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Left Interactive Step Area */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <MotionDiv
                  key="step-1"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 8 }}
                  transition={{ duration: 0.18 }}
                >
                  <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-heading text-lg font-bold text-ink-primary">
                        1. Review Cart Items ({summary.totalUnits})
                      </h2>
                      <Link to="/cart" className="text-xs font-bold underline hover:text-[#B45309]">
                        Edit Cart
                      </Link>
                    </div>

                    <ul className="divide-y divide-line">
                      {(validation?.items || cart).map((item) => (
                        <li key={item.key} className="flex items-center gap-3 py-3">
                          <div className="w-16 shrink-0">
                            <ProductImage
                              src={item.image?.url}
                              alt={item.productName}
                              preset="thumb"
                              compact
                              tone="light"
                              width={128}
                              height={128}
                              className="p-1"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                              {item.brandName}
                            </p>
                            <p className="truncate font-heading text-sm font-bold text-ink-primary">
                              {item.productName}
                            </p>
                            <p className="text-xs text-ink-secondary">
                              {item.flavour} · {item.sizeLabel} · Qty{' '}
                              {item.validQuantity ?? item.quantity}
                            </p>
                          </div>
                          <span className="font-heading text-sm font-bold text-ink-primary">
                            {formatInr(item.lineSubtotalInr ?? item.priceInr * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      disabled={issues.length > 0 || !summary.canCheckout}
                      onClick={() => setStep(2)}
                      className="w-full"
                    >
                      Continue to Delivery Address
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Card>
                </MotionDiv>
              )}

              {step === 2 && (
                <MotionDiv
                  key="step-2"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 8 }}
                  transition={{ duration: 0.18 }}
                >
                  <form onSubmit={handleAddressContinue}>
                    <Card className="p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
                          <MapPin className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
                          2. Select or Add Delivery Address
                        </h2>
                        <Link
                          to="/account/addresses"
                          className="text-xs font-semibold underline hover:text-[#B45309]"
                        >
                          Manage Saved Addresses
                        </Link>
                      </div>

                      {savedAddresses.length > 0 && (
                        <div className="space-y-2.5">
                          <div className="grid gap-3 sm:grid-cols-2">
                            {savedAddresses.map((saved) => {
                              const isChosen =
                                !useNewAddress && String(saved._id) === String(selectedAddressId);
                              return (
                                <button
                                  key={saved._id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedAddressId(String(saved._id));
                                    setUseNewAddress(false);
                                  }}
                                  className={cn(
                                    'rounded-xl border p-3.5 text-left text-xs transition-all',
                                    isChosen
                                      ? 'border-accent-yellow bg-accent-yellowLight shadow-sm'
                                      : 'border-line bg-surface-secondary hover:border-ink-primary/40'
                                  )}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-ink-primary">
                                      {saved.label || 'Home'} · {saved.fullName}
                                    </span>
                                    {saved.isDefault && <Badge variant="soft">Default</Badge>}
                                  </div>
                                  <p className="mt-1 text-ink-secondary line-clamp-2">
                                    {saved.street}, {saved.city} — {saved.pincode}
                                  </p>
                                  <p className="mt-1 font-medium text-ink-primary">
                                    +91 {saved.phone}
                                  </p>
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => setUseNewAddress((prev) => !prev)}
                            className="text-xs font-bold text-ink-primary underline hover:text-[#B45309]"
                          >
                            {useNewAddress ? '← Use a saved address above' : '+ Ship to a new address'}
                          </button>
                        </div>
                      )}

                      {useNewAddress && (
                        <div className="space-y-4 border-t border-line pt-4">
                          <div className="grid gap-4 sm:grid-cols-2">
                            <Input
                              required
                              label="Full Name"
                              type="text"
                              minLength={2}
                              value={addressForm.fullName}
                              onChange={(e) =>
                                setAddressForm((p) => ({ ...p, fullName: e.target.value }))
                              }
                            />
                            <Input
                              required
                              label="10-Digit Mobile Number"
                              type="tel"
                              pattern="[6-9][0-9]{9}"
                              placeholder="9876543210"
                              value={addressForm.phone}
                              onChange={(e) =>
                                setAddressForm((p) => ({ ...p, phone: e.target.value }))
                              }
                            />
                          </div>

                          <Input
                            required
                            label="Street / Flat / Building"
                            type="text"
                            minLength={5}
                            value={addressForm.street}
                            onChange={(e) =>
                              setAddressForm((p) => ({ ...p, street: e.target.value }))
                            }
                          />

                          <Input
                            label="Landmark (Optional)"
                            type="text"
                            value={addressForm.landmark}
                            onChange={(e) =>
                              setAddressForm((p) => ({ ...p, landmark: e.target.value }))
                            }
                          />

                          <div className="grid gap-4 sm:grid-cols-3">
                            <Input
                              required
                              label="City"
                              type="text"
                              value={addressForm.city}
                              onChange={(e) =>
                                setAddressForm((p) => ({ ...p, city: e.target.value }))
                              }
                            />
                            <Input
                              required
                              label="State"
                              type="text"
                              value={addressForm.state}
                              onChange={(e) =>
                                setAddressForm((p) => ({ ...p, state: e.target.value }))
                              }
                            />
                            <Input
                              required
                              label="PIN Code"
                              type="text"
                              pattern="[0-9]{6}"
                              placeholder="560001"
                              value={addressForm.pincode}
                              onChange={(e) =>
                                setAddressForm((p) => ({ ...p, pincode: e.target.value }))
                              }
                            />
                          </div>

                          <label className="flex items-center gap-2 text-xs font-medium text-ink-primary">
                            <input
                              type="checkbox"
                              checked={saveNewAddress}
                              onChange={(e) => setSaveNewAddress(e.target.checked)}
                              className="h-4 w-4 accent-accent-yellow"
                            />
                            Save this address to my account for future orders
                          </label>
                        </div>
                      )}

                      {/* Delivery Method Info */}
                      <div className="rounded-xl border border-line bg-surface-secondary p-4">
                        <div className="flex items-center gap-2 text-xs font-bold text-ink-primary">
                          <Truck className="h-4 w-4" aria-hidden="true" />
                          <span>Delivery Method: Standard Pan-India Dispatch</span>
                        </div>
                        <p className="mt-1 text-[11px] text-ink-secondary">
                          No flat or carrier shipping charges are configured yet; subtotal reflects
                          trusted item pricing only.
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <Button type="button" variant="outline" onClick={() => setStep(1)}>
                          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                          Back
                        </Button>
                        <Button type="submit" variant="primary" size="lg" className="flex-1">
                          Review Order &amp; Payment
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </Card>
                  </form>
                </MotionDiv>
              )}

              {step === 3 && (
                <MotionDiv
                  key="step-3"
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 8 }}
                  transition={{ duration: 0.18 }}
                >
                  <Card className="p-6 space-y-5">
                    <div className="flex items-center justify-between">
                      <h2 className="inline-flex items-center gap-2 font-heading text-lg font-bold text-ink-primary">
                        <CreditCard className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
                        3. Payment &amp; Final Confirmation
                      </h2>
                      <Badge variant="yellow">Razorpay Test Mode</Badge>
                    </div>

                    {activeDeliveryAddress && (
                      <div className="rounded-xl border border-line bg-surface-secondary p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold uppercase tracking-wider text-ink-primary">
                            Delivering To
                          </span>
                          <button
                            type="button"
                            onClick={() => setStep(2)}
                            className="font-bold underline hover:text-[#B45309]"
                          >
                            Change
                          </button>
                        </div>
                        <p className="mt-1.5 text-ink-secondary">
                          <strong className="text-ink-primary">
                            {activeDeliveryAddress.fullName}
                          </strong>{' '}
                          · +91 {activeDeliveryAddress.phone}
                          <br />
                          {activeDeliveryAddress.street}, {activeDeliveryAddress.city},{' '}
                          {activeDeliveryAddress.state} — {activeDeliveryAddress.pincode}
                        </p>
                      </div>
                    )}

                    {/* Payment Method Card */}
                    <div className="rounded-2xl border-2 border-accent-yellow bg-accent-yellowLight/50 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Lock className="h-4 w-4 text-ink-primary" aria-hidden="true" />
                          <span className="font-heading text-sm font-bold text-ink-primary">
                            Razorpay Checkout (UPI / Cards / NetBanking — Test Mode)
                          </span>
                        </div>
                        <Badge variant={gatewayInfo.configured ? 'yellow' : 'neutral'}>
                          {gatewayInfo.configured ? 'Test Gateway Ready' : 'Config Required'}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-ink-secondary">
                        Payment signature (`HMAC-SHA256`) and order totals are strictly verified on
                        the backend before confirming your order. Card details are never stored on
                        this server.
                      </p>

                      {!gatewayInfo.configured && (
                        <Alert variant="warning" className="mt-2">
                          `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are not configured on the
                          server. Submitting will record your order as <strong>Pending Payment</strong>{' '}
                          without simulating fake capture.
                        </Alert>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => setStep(2)}
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        Back
                      </Button>

                      <Button
                        type="button"
                        variant="primary"
                        size="lg"
                        disabled={submitting || issues.length > 0 || !summary.canCheckout}
                        onClick={handlePlaceOrder}
                        className="flex-1"
                      >
                        {paymentStatusState === 'creating'
                          ? 'Creating Order...'
                          : paymentStatusState === 'verifying'
                            ? 'Verifying Payment Signature...'
                            : paymentStatusState === 'gateway'
                              ? 'Awaiting Gateway Completion...'
                              : gatewayInfo.configured
                                ? `Pay ${formatInr(payableTotal)} with Razorpay (Test)`
                                : `Create Pending Order (${formatInr(payableTotal)})`}
                      </Button>
                    </div>
                  </Card>
                </MotionDiv>
              )}
            </AnimatePresence>
          </div>

          {/* Right Sticky Order Summary */}
          <aside className="lg:col-span-5">
            <Card tone="muted" className="p-6 lg:sticky lg:top-24">
              <h2 className="font-heading text-lg font-bold text-ink-primary">
                Order Summary ({summary.totalUnits} items)
              </h2>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setCouponError('');
                  if (!couponInput.trim()) return;
                  try {
                    const res = await validateCheckoutCoupon({
                      code: couponInput.trim(),
                      subtotalInr: summary.subtotalInr,
                    });
                    setAppliedCoupon(res);
                    setIdempotencyKey(createIdempotencyKey());
                  } catch (err) {
                    setAppliedCoupon(null);
                    setCouponError(err.message || 'Invalid coupon code.');
                  }
                }}
                className="mt-4 flex gap-2"
              >
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. AUREA10)"
                  className="flex-1 rounded-xl border border-line bg-surface-primary px-3 py-2 font-mono text-xs uppercase outline-none focus:border-ink-primary"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-surface-dark px-3.5 py-2 text-xs font-bold text-accent-yellow hover:bg-black"
                >
                  Apply
                </button>
              </form>
              {couponError && <p className="mt-1.5 text-xs font-semibold text-red-600">{couponError}</p>}
              {appliedCoupon && (
                <div className="mt-2 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                  <span>Applied {appliedCoupon.code} (− {formatInr(appliedCoupon.discountInr)})</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                    }}
                    className="underline"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="mt-4 space-y-2.5 border-b border-line pb-4 text-sm">
                <div className="flex justify-between text-ink-secondary">
                  <span>MRP Total</span>
                  <span className="font-semibold text-ink-primary">
                    {formatInr(summary.mrpTotalInr || summary.subtotalInr)}
                  </span>
                </div>
                {summary.totalSavingsInr > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Catalogue Savings</span>
                    <span className="font-semibold">− {formatInr(summary.totalSavingsInr)}</span>
                  </div>
                )}
                {appliedCoupon?.discountInr > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon ({appliedCoupon.code})</span>
                    <span className="font-semibold">− {formatInr(appliedCoupon.discountInr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-ink-secondary">
                  <span>Trusted Subtotal</span>
                  <span className="font-bold text-ink-primary">{formatInr(discountedSubtotal)}</span>
                </div>
                <div className="flex justify-between text-ink-secondary">
                  <span>Shipping</span>
                  <span className="text-xs font-semibold text-ink-primary">
                    {shippingConfigured
                      ? shippingCharge === 0
                        ? 'FREE'
                        : formatInr(shippingCharge)
                      : 'Pending rule config (₹0)'}
                  </span>
                </div>
                <div className="flex justify-between text-ink-secondary">
                  <span>Taxes {gstRate > 0 ? `(${gstRate}% GST)` : ''}</span>
                  <span className="text-xs">
                    {gstIncluded ? 'Included in price' : formatInr(taxCharge)}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <span className="font-heading text-base font-bold text-ink-primary">
                  Final Payable
                </span>
                <span className="font-heading text-2xl font-bold text-ink-primary">
                  {formatInr(payableTotal)}
                </span>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-[11px] text-ink-secondary">
                <ShieldCheck className="h-4 w-4 shrink-0 text-ink-primary" aria-hidden="true" />
                <span>Amounts verified on server; frontend prices are never trusted.</span>
              </div>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
