import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useStore } from '@/hooks/useStore';
import { validateProductSelection } from '@/services/catalogService';
import { validateWishlistWithServer } from '@/services/cartService';
import ProductImage from '@/components/common/ProductImage';
import { Alert, Badge, Button, Card, EmptyState, PriceDisplay } from '@/components/ui';
import { getPrimaryProductImage } from '@/utils/formatters';
import { PRODUCT_GRID_CLASSES } from '@/utils/catalogFilters';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;

export default function WishlistPage() {
  const {
    cart,
    wishlist,
    wishlistCount,
    removeFromWishlist,
    reconcileValidatedWishlist,
    moveWishlistToCart,
  } = useStore();

  const prefersReducedMotion = useReducedMotion();
  const [selectedVariantBySlug, setSelectedVariantBySlug] = useState({});
  const [movingSlug, setMovingSlug] = useState('');
  const [unavailableRemovedCount, setUnavailableRemovedCount] = useState(0);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (wishlist.length === 0) return;
    let active = true;
    validateWishlistWithServer(wishlist)
      .then((res) => {
        if (!active || !res) return;
        if (res.unavailableCount > 0) {
          setUnavailableRemovedCount(res.unavailableCount);
        }
        reconcileValidatedWishlist(res.items || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
    // Run on mount to refresh saved wishlist prices/stock cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMoveToCart = async (product, chosenVariant) => {
    if (!product || !chosenVariant || movingSlug) return;
    setMovingSlug(product.slug);
    setFeedback(null);

    try {
      const key = `${product.slug}::${chosenVariant.sku}`;
      const existingQty = cart.find((c) => c.key === key)?.quantity || 0;

      await validateProductSelection(product.slug, {
        sku: chosenVariant.sku,
        quantity: 1,
        existingQuantity: existingQty,
      });

      const res = moveWishlistToCart(product, chosenVariant);
      if (res && res.ok === false) {
        setFeedback({ type: 'error', message: res.error });
        return;
      }

      setFeedback({
        type: 'success',
        message: `Moved ${product.name} (${chosenVariant.flavour}) to your cart.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to move item to cart right now.',
      });
    } finally {
      setMovingSlug('');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="soft">Saved</Badge>
          <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
            Your Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Save favourite proteins, creatine, and daily essentials across sessions.
          </p>
        </div>

        {wishlist.length > 0 && (
          <Button to="/shop" variant="outline" size="sm">
            Continue Browsing
          </Button>
        )}
      </div>

      {unavailableRemovedCount > 0 && (
        <Alert variant="info" className="mt-6">
          {unavailableRemovedCount} discontinued or unavailable product(s) were cleared from your
          saved list.
        </Alert>
      )}

      {feedback && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'} className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              {feedback.type === 'success' && <Check className="h-4 w-4" aria-hidden="true" />}
              {feedback.message}
            </span>
            {feedback.type === 'success' && (
              <Link to="/cart" className="font-bold text-ink-primary underline hover:text-[#B45309]">
                View Cart →
              </Link>
            )}
          </div>
        </Alert>
      )}

      {wishlist.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Your wishlist is currently empty."
          description="Save your favourite proteins, creatine, and vitamins to compare or move to cart anytime."
          actionLabel="Browse Supplements"
          actionTo="/shop"
          className="mt-8"
        />
      ) : (
        <div className={`mt-8 py-1 ${PRODUCT_GRID_CLASSES}`}>
          <AnimatePresence initial={false}>
            {wishlist.map((product) => {
              const variants = product.variants || [];
              const selectedIdx = selectedVariantBySlug[product.slug] ?? 0;
              const activeVariant = variants[selectedIdx] || variants[0];
              const img = getPrimaryProductImage(product, activeVariant);
              const stockCount = Number(activeVariant?.stock ?? 0);
              const isBusy = movingSlug === product.slug;

              return (
                <MotionDiv
                  key={product.slug}
                  layout={!prefersReducedMotion}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                >
                  <Card className="flex h-full flex-col p-3.5 sm:p-5">
                    <Link to={`/products/${product.slug}`}>
                      <ProductImage
                        src={img.url}
                        alt={img.alt || product.name}
                        isPlaceholder={img.isPlaceholder}
                        preset="card"
                        tone="light"
                      />
                    </Link>

                    <div className="mt-4 flex-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                        {product.brand?.name}
                      </p>
                      <Link
                        to={`/products/${product.slug}`}
                        className="mt-1 block font-heading text-base font-bold text-ink-primary hover:text-[#B45309] line-clamp-2"
                      >
                        {product.name}
                      </Link>

                      {variants.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {variants.map((v, idx) => (
                            <button
                              key={v.sku}
                              type="button"
                              onClick={() =>
                                setSelectedVariantBySlug((prev) => ({ ...prev, [product.slug]: idx }))
                              }
                              className={cn(
                                'rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors',
                                idx === selectedIdx
                                  ? 'border-accent-yellow bg-accent-yellowLight font-semibold text-ink-primary'
                                  : 'border-line bg-surface-secondary text-ink-secondary hover:border-ink-primary/40'
                              )}
                            >
                              {v.flavour} · {v.sizeLabel}
                            </button>
                          ))}
                        </div>
                      )}

                      {activeVariant && (
                        <PriceDisplay
                          priceInr={activeVariant.priceInr}
                          mrpInr={activeVariant.mrpInr}
                          stock={stockCount}
                          showDiscountBadge={false}
                          showStockLabel
                          className="mt-3"
                        />
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-line pt-3">
                      <button
                        type="button"
                        disabled={!activeVariant || stockCount <= 0 || isBusy}
                        onClick={() => handleMoveToCart(product, activeVariant)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent-yellow px-3 py-2 text-xs font-bold text-ink-primary transition-colors hover:bg-[#CA9A06] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                        {isBusy ? 'Adding...' : stockCount <= 0 ? 'Out of Stock' : 'Move to Cart'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromWishlist(product.slug)}
                        aria-label={`Remove ${product.name} from wishlist`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-secondary text-ink-secondary transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </Card>
                </MotionDiv>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
