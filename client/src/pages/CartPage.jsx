import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useStore } from '@/hooks/useStore';
import { validateCartWithServer } from '@/services/cartService';
import ProductImage from '@/components/common/ProductImage';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  QuantitySelector,
  SkeletonBox,
} from '@/components/ui';
import { formatInr, getDiscountPercent } from '@/utils/formatters';

const MotionDiv = motion.div;

export default function CartPage() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartMrpTotal,
    cartTotalSavings,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    reconcileValidatedCart,
  } = useStore();

  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [validation, setValidation] = useState(null);
  const [validating, setValidating] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState('');

  const runServerValidation = useCallback(
    async (itemsToCheck) => {
      if (!itemsToCheck || itemsToCheck.length === 0) {
        setValidation(null);
        setValidationError('');
        return null;
      }

      setValidating(true);
      setValidationError('');
      try {
        const result = await validateCartWithServer(itemsToCheck);
        setValidation(result);
        const hasDiff = (result.items || []).some(
          (srv) =>
            srv.priceChanged ||
            srv.status === 'insufficient_stock' ||
            srv.availableStock !== itemsToCheck.find((c) => c.key === srv.key)?.stock
        );
        if (hasDiff) {
          reconcileValidatedCart(result.items);
        }
        return result;
      } catch (err) {
        setValidationError(err?.message || 'Could not verify cart pricing and stock.');
        return null;
      } finally {
        setValidating(false);
      }
    },
    [reconcileValidatedCart]
  );

  // Sync authoritative stock & pricing when cart keys/quantities change
  const cartSignature = cart.map((c) => `${c.key}:${c.quantity}`).join('|');

  useEffect(() => {
    if (cart.length === 0) {
      setValidation(null);
      setValidationError('');
      return;
    }
    runServerValidation(cart);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartSignature]);

  const serverItemsByKey = new Map((validation?.items || []).map((item) => [item.key, item]));

  const summary = validation?.summary || {
    totalUnits: cartCount,
    subtotalInr: cartSubtotal,
    mrpTotalInr: cartMrpTotal,
    totalSavingsInr: cartTotalSavings,
    shippingConfigured: false,
    deliveryChargeInr: null,
    estimatedTotalInr: cartSubtotal,
    canCheckout: cart.length > 0 && cart.every((i) => Number(i.stock) > 0),
  };

  const issues = validation?.issues || [];

  const handleCheckout = async () => {
    if (cart.length === 0 || checkingOut) return;
    setCheckingOut(true);
    setFeedbackNotice('');
    try {
      const latest = await validateCartWithServer(cart);
      setValidation(latest);
      if (!latest?.summary?.canCheckout || (latest.issues || []).length > 0) {
        setFeedbackNotice(
          latest?.issues?.[0]?.message ||
            'Please resolve stock or unavailable items in your cart before checking out.'
        );
        return;
      }
      navigate('/checkout');
    } catch (err) {
      setFeedbackNotice(err?.message || 'Unable to verify cart stock before checkout.');
    } finally {
      setCheckingOut(false);
    }
  };

  const handleConfirmClear = () => {
    clearCart();
    setClearModalOpen(false);
    setValidation(null);
    setFeedbackNotice('Your shopping cart has been cleared.');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="soft">Shopping Bag</Badge>
          <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
            Shopping Cart{cartCount > 0 ? ` (${cartCount})` : ''}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Prices and variant availability are verified against the catalogue before checkout.
          </p>
        </div>

        {cart.length > 0 && (
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => runServerValidation(cart)}
              disabled={validating}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${validating ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Refresh Stock
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setClearModalOpen(true)}
              className="text-red-700 hover:bg-red-50 hover:text-red-800"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Cart
            </Button>
          </div>
        )}
      </div>

      {feedbackNotice && (
        <Alert variant="info" className="mt-6">
          {feedbackNotice}
        </Alert>
      )}

      {validationError && (
        <Alert variant="error" title="Cart verification error" className="mt-6">
          <p>{validationError}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => runServerValidation(cart)}
            className="mt-3"
          >
            Retry Verification
          </Button>
        </Alert>
      )}

      {issues.length > 0 && (
        <Alert variant="warning" title="Action required before checkout" className="mt-6">
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {issues.map((issue) => (
              <li key={issue.key}>{issue.message}</li>
            ))}
          </ul>
        </Alert>
      )}

      {cart.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Your shopping cart is empty."
          description="Explore genuine whey proteins, creatine, pre-workouts, and daily essentials across trusted brands."
          actionLabel="Start Shopping"
          actionTo="/shop"
          className="mt-8"
        />
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Left: Cart Items */}
          <div className="space-y-4 lg:col-span-8">
            <AnimatePresence initial={false}>
              {cart.map((item) => {
                const srv = serverItemsByKey.get(item.key);
                const unitPrice = srv?.priceInr ?? item.priceInr;
                const unitMrp = srv?.mrpInr ?? item.mrpInr;
                const liveStock = srv ? srv.availableStock : Number(item.stock ?? 0);
                const discount = getDiscountPercent(unitMrp, unitPrice);
                const isUnavailable = srv?.status === 'unavailable';
                const isOutOfStock = srv?.status === 'out_of_stock' || (!isUnavailable && liveStock <= 0);
                const lineSubtotal = srv ? srv.lineSubtotalInr : unitPrice * item.quantity;

                return (
                  <MotionDiv
                    key={item.key}
                    layout={!prefersReducedMotion}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Card
                      className={`p-4 sm:p-5 ${
                        isUnavailable || isOutOfStock ? 'border-red-300 bg-red-50/40' : ''
                      }`}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        <Link to={`/products/${item.productSlug}`} className="w-24 shrink-0">
                          <ProductImage
                            src={srv?.image?.url || item.image?.url}
                            alt={srv?.image?.alt || item.image?.alt || `${item.productName} ${item.flavour}`}
                            isPlaceholder={srv?.image?.isPlaceholder ?? item.image?.isPlaceholder}
                            preset="thumb"
                            compact
                            tone="light"
                            width={192}
                            height={192}
                            className="p-1.5"
                          />
                        </Link>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                              {item.brandName}
                            </p>
                            {isUnavailable ? (
                              <Badge variant="neutral" className="bg-red-100 text-red-800">
                                Unavailable
                              </Badge>
                            ) : isOutOfStock ? (
                              <Badge variant="neutral" className="bg-red-100 text-red-800">
                                Out of Stock
                              </Badge>
                            ) : liveStock <= 10 ? (
                              <Badge variant="soft">Only {liveStock} left</Badge>
                            ) : (
                              <Badge variant="neutral">In Stock</Badge>
                            )}
                          </div>

                          <Link
                            to={`/products/${item.productSlug}`}
                            className="mt-1 block font-heading text-base font-bold text-ink-primary hover:text-[#B45309]"
                          >
                            {item.productName}
                          </Link>

                          <p className="mt-1 text-xs text-ink-secondary">
                            Flavour: <span className="font-semibold text-ink-primary">{item.flavour}</span> ·{' '}
                            Size: <span className="font-semibold text-ink-primary">{item.sizeLabel}</span> ·{' '}
                            SKU <span className="font-mono">{item.sku}</span>
                          </p>

                          <div className="mt-2 flex flex-wrap items-baseline gap-2">
                            <span className="font-heading text-sm font-bold text-ink-primary">
                              {formatInr(unitPrice)} each
                            </span>
                            {unitMrp > unitPrice && (
                              <span className="text-xs text-ink-secondary line-through">
                                {formatInr(unitMrp)}
                              </span>
                            )}
                            {discount > 0 && <Badge variant="yellow">Save {discount}%</Badge>}
                          </div>

                          {srv?.priceChanged && (
                            <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              Price synced to current catalogue price.
                            </p>
                          )}
                          {srv?.message && (
                            <p className="mt-1.5 text-xs font-medium text-red-700">{srv.message}</p>
                          )}
                        </div>

                        <div className="flex flex-row items-center justify-between gap-4 border-t border-line pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                          <div className="text-left sm:text-right">
                            <p className="text-[11px] uppercase tracking-wider text-ink-secondary">
                              Subtotal
                            </p>
                            <p className="font-heading text-base font-bold text-ink-primary">
                              {formatInr(lineSubtotal)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2.5">
                            {!isUnavailable && !isOutOfStock && (
                              <QuantitySelector
                                value={item.quantity}
                                min={1}
                                max={Math.max(1, liveStock)}
                                onChange={(nextQty) => updateCartQuantity(item.key, nextQty)}
                                itemLabel={item.productName}
                                size="sm"
                              />
                            )}

                            <button
                              type="button"
                              aria-label={`Remove ${item.productName} (${item.flavour}) from cart`}
                              onClick={() => removeFromCart(item.key)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface-secondary text-ink-secondary transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </Card>
                  </MotionDiv>
                );
              })}
            </AnimatePresence>
          </div>

          {/* Right: Sticky Desktop Summary */}
          <aside className="lg:col-span-4">
            <Card tone="muted" className="p-6 lg:sticky lg:top-24">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-bold text-ink-primary">Order Summary</h2>
                {validating && <SkeletonBox className="h-4 w-16 rounded-full" />}
              </div>

              <div className="mt-4 space-y-2.5 border-b border-line pb-4 text-sm">
                <div className="flex justify-between text-ink-secondary">
                  <span>Items ({summary.totalUnits})</span>
                  <span className="font-semibold text-ink-primary">
                    {formatInr(summary.mrpTotalInr || summary.subtotalInr)}
                  </span>
                </div>

                {summary.totalSavingsInr > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Verified Discounts</span>
                    <span className="font-semibold">− {formatInr(summary.totalSavingsInr)}</span>
                  </div>
                )}

                <div className="flex justify-between text-ink-secondary">
                  <span>Cart Subtotal</span>
                  <span className="font-bold text-ink-primary">{formatInr(summary.subtotalInr)}</span>
                </div>

                <div className="flex items-start justify-between gap-3 text-ink-secondary">
                  <span>Delivery Charges</span>
                  <span className="text-right text-xs">
                    {summary.shippingConfigured && summary.deliveryChargeInr !== null
                      ? formatInr(summary.deliveryChargeInr)
                      : 'Calculated at checkout'}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <span className="font-heading text-base font-bold text-ink-primary">Total</span>
                <span className="font-heading text-2xl font-bold text-ink-primary">
                  {formatInr(summary.estimatedTotalInr)}
                </span>
              </div>

              {!summary.shippingConfigured && (
                <p className="mt-2 text-[11px] leading-relaxed text-ink-secondary">
                  Delivery charges are determined at checkout based on destination PIN code and
                  active courier rules.
                </p>
              )}

              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={checkingOut || !summary.canCheckout}
                onClick={handleCheckout}
                className="mt-5 w-full"
              >
                {checkingOut ? (
                  'Verifying Stock...'
                ) : (
                  <>
                    Proceed to Checkout
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>

              <Button to="/shop" variant="outline" size="lg" className="mt-3 w-full">
                Continue Shopping
              </Button>

              <div className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-[11px] text-ink-secondary">
                <ShieldCheck className="h-4 w-4 shrink-0 text-ink-primary" aria-hidden="true" />
                <span>Trusted database prices & live inventory verification on checkout.</span>
              </div>
            </Card>
          </aside>
        </div>
      )}

      {/* Clear Cart Confirmation Modal */}
      <Modal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        title="Clear Shopping Cart?"
        maxWidthClass="max-w-md"
      >
        <p className="mt-3 text-sm text-ink-secondary">
          Are you sure you want to remove all {cart.length} item line(s) from your shopping bag?
          This action cannot be undone.
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <Button type="button" variant="outline" size="md" onClick={() => setClearModalOpen(false)}>
            Keep Items
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleConfirmClear}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            Yes, Clear Cart
          </Button>
        </div>
      </Modal>
    </div>
  );
}
