import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  Heart,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { apiRequest } from '@/services/apiClient';
import {
  fetchProductBySlug,
  fetchRelatedProducts,
  validateProductSelection,
} from '@/services/catalogService';
import ProductGallery from '@/components/product/ProductGallery';
import ProductVariantSelector from '@/components/product/ProductVariantSelector';
import ProductDetailSections from '@/components/product/ProductDetailSections';
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  PriceDisplay,
  QuantitySelector,
  SkeletonBox,
} from '@/components/ui';
import { useStore } from '@/hooks/useStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { cn } from '@/utils/cn';

const MotionDiv = motion.div;

export default function ProductDetailsPage() {
  const { slug } = useParams();
  const prefersReducedMotion = useReducedMotion();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [activeImageUrl, setActiveImageUrl] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [loading, setLoading] = useState(true);
  const [relatedLoading, setRelatedLoading] = useState(true);
  const [error, setError] = useState(null);
  const [alertEmail, setAlertEmail] = useState('');
  const [alertStatus, setAlertStatus] = useState('');
  const [alertSubmitting, setAlertSubmitting] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [validatingCart, setValidatingCart] = useState(false);
  const [cartFeedback, setCartFeedback] = useState(null);

  const { cart, addToCart, toggleWishlist, isWishlisted } = useStore();

  const retry = useCallback(() => setReloadNonce((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setRelatedLoading(true);
    setError(null);
    setCartFeedback(null);
    setSelectedVariantIdx(0);
    setQuantity(1);

    fetchProductBySlug(slug)
      .then((data) => {
        if (!active) return;
        setProduct(data);
        const initialVarImg = data.variants?.[0]?.images?.[0]?.url;
        setActiveImageUrl(initialVarImg || data.images?.[0]?.url || '');

        fetchRelatedProducts(data.slug || slug, 4)
          .then((rel) => {
            if (active) setRelatedProducts(rel);
          })
          .catch(() => {
            if (active) setRelatedProducts([]);
          })
          .finally(() => {
            if (active) setRelatedLoading(false);
          });
      })
      .catch((err) => {
        if (!active) return;
        setProduct(null);
        setError(err?.message || 'Unable to load supplement details.');
        setRelatedLoading(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, reloadNonce]);

  const variants = product?.variants || [];
  const activeVariant = variants[selectedVariantIdx] || variants[0];

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const combined = [...(activeVariant?.images || []), ...(product.images || [])];
    const seen = new Set();
    return combined.filter((img) => {
      if (!img?.url || seen.has(img.url)) return false;
      seen.add(img.url);
      return true;
    });
  }, [product, activeVariant]);

  const currentCartQtyForVariant = useMemo(() => {
    if (!product || !activeVariant) return 0;
    const key = `${product.slug}::${activeVariant.sku}`;
    return cart.find((item) => item.key === key)?.quantity || 0;
  }, [cart, product, activeVariant]);

  const availableStock = Number(activeVariant?.stock ?? 0);
  const maxAddableQty = Math.max(0, availableStock - currentCartQtyForVariant);
  const isOutOfStock = !activeVariant || availableStock <= 0;

  const productJsonLd = useMemo(() => {
    if (!product || !activeVariant) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.shortDescription || product.description,
      sku: activeVariant.sku,
      ...(galleryImages[0]?.url ? { image: galleryImages.map((g) => g.url) } : {}),
      ...(product.brand?.name
        ? { brand: { '@type': 'Brand', name: product.brand.name } }
        : {}),
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: Number(activeVariant.priceInr || 0),
        availability:
          availableStock > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        itemCondition: 'https://schema.org/NewCondition',
      },
    };
  }, [product, activeVariant, galleryImages, availableStock]);

  usePageSeo({
    title: product
      ? `${product.name}${product.brand?.name ? ` — ${product.brand.name}` : ''}`
      : 'Supplement Details',
    description:
      product?.shortDescription ||
      'Authentic multi-brand supplement specifications, verified variants, and pricing.',
    canonicalPath: product ? `/products/${product.slug}` : `/products/${slug}`,
    ogType: 'product',
    ogImage: galleryImages[0]?.url,
    jsonLd: productJsonLd,
  });

  const handleVariantSelect = (idx) => {
    setSelectedVariantIdx(idx);
    setCartFeedback(null);
    const chosen = variants[idx];
    const nextStock = Number(chosen?.stock ?? 0);
    setQuantity((prev) => (nextStock <= 0 ? 1 : Math.min(Math.max(1, prev), nextStock)));
    if (chosen?.images?.[0]?.url) {
      setActiveImageUrl(chosen.images[0].url);
    }
  };

  const handleAddToCart = async () => {
    if (!product || !activeVariant || isOutOfStock || validatingCart) return;
    setValidatingCart(true);
    setCartFeedback(null);

    try {
      await validateProductSelection(product.slug, {
        sku: activeVariant.sku,
        quantity,
        existingQuantity: currentCartQtyForVariant,
      });

      const result = addToCart(product, activeVariant, quantity);
      if (result && result.ok === false) {
        setCartFeedback({ type: 'error', message: result.error });
        return;
      }

      setCartFeedback({
        type: 'success',
        message: `Added ${quantity} × ${product.name} (${activeVariant.flavour}, ${activeVariant.sizeLabel}) to your cart.`,
      });
    } catch (err) {
      setCartFeedback({
        type: 'error',
        message: err?.message || 'Unable to verify variant stock with the server.',
      });
    } finally {
      setValidatingCart(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <SkeletonBox className="mb-6 h-5 w-64" />
        <div className="grid gap-10 lg:grid-cols-12">
          <SkeletonBox className="aspect-square rounded-2xl lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <SkeletonBox className="h-6 w-40" />
            <SkeletonBox className="h-12 w-full" />
            <SkeletonBox className="h-24 w-full" />
            <SkeletonBox className="h-44 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState
          icon={Package}
          title="Product Unavailable"
          description={error || 'Unable to load product.'}
          actionLabel="Back to Shop"
          actionTo="/shop"
        />
        <div className="mt-4 flex justify-center">
          <Button type="button" variant="secondary" size="sm" onClick={retry}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Retry Loading
          </Button>
        </div>
      </div>
    );
  }

  const wishlisted = isWishlisted(product.slug);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Breadcrumb
        className="mb-6"
        items={[
          { label: 'Home', to: '/' },
          {
            label: product.category?.name || 'Category',
            to: `/categories/${product.category?.slug}`,
          },
          { label: product.name },
        ]}
      />

      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left: Product Gallery */}
        <MotionDiv
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="lg:col-span-6"
        >
          <ProductGallery
            images={galleryImages}
            productName={product.name}
            activeUrl={activeImageUrl}
            onSelectUrl={setActiveImageUrl}
          />
        </MotionDiv>

        {/* Right: Primary Product Info & Controls */}
        <MotionDiv
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: prefersReducedMotion ? 0 : 0.05 }}
          className="lg:col-span-6"
        >
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <Link to={`/brands/${product.brand?.slug}`}>
              <Badge variant="soft">{product.brand?.name}</Badge>
            </Link>
            <Link
              to={`/categories/${product.category?.slug}`}
              className="font-semibold text-ink-secondary hover:text-ink-primary transition-colors"
            >
              {product.category?.name}
            </Link>
            {product.brand?.countryOfOrigin && (
              <span className="text-ink-secondary">· Origin: {product.brand.countryOfOrigin}</span>
            )}
          </div>

          <h1 className="mt-3 font-heading text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">
            {product.name}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            {product.shortDescription}
          </p>

          {/* Price & Inventory Status */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-y border-line py-5">
            <PriceDisplay
              priceInr={activeVariant?.priceInr}
              mrpInr={activeVariant?.mrpInr}
              size="lg"
            />
            <div className="text-right">
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-3 py-1 text-xs font-bold',
                  isOutOfStock
                    ? 'bg-red-50 text-red-700'
                    : availableStock <= 10
                      ? 'bg-accent-yellowLight text-ink-primary'
                      : 'bg-surface-secondary text-ink-primary'
                )}
              >
                {isOutOfStock
                  ? 'Out of Stock'
                  : availableStock <= 10
                    ? `Low Stock (${availableStock} units)`
                    : `In Stock (${availableStock} units)`}
              </span>
              <p className="mt-1 text-[11px] text-ink-secondary">
                {product.inventorySource === 'live_supplier'
                  ? 'Live supplier stock'
                  : 'Catalog inventory'}
              </p>
            </div>
          </div>

          {/* Independent Flavour + Size/Weight Variant Selectors */}
          <div className="mt-6">
            <ProductVariantSelector
              variants={variants}
              selectedIndex={selectedVariantIdx}
              onSelectIndex={handleVariantSelect}
            />
          </div>

          {/* Purchase Controls */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <QuantitySelector
              value={quantity}
              min={1}
              max={Math.max(1, maxAddableQty || availableStock || 1)}
              onChange={(nextQty) => {
                setCartFeedback(null);
                setQuantity(nextQty);
              }}
              itemLabel={product.name}
              size="md"
            />

            <button
              type="button"
              disabled={isOutOfStock || validatingCart}
              onClick={handleAddToCart}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-accent-yellow px-6 py-3.5 text-sm font-bold text-ink-primary shadow-sm transition-colors hover:bg-[#CA9A06] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {validatingCart ? (
                'Checking Stock...'
              ) : isOutOfStock ? (
                'Currently Unavailable'
              ) : cartFeedback?.type === 'success' ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Add More to Cart
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  Add to Cart
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              aria-pressed={wishlisted}
              className={cn(
                'inline-flex h-12 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors',
                wishlisted
                  ? 'border-accent-yellow bg-accent-yellow text-ink-primary'
                  : 'border-line bg-surface-primary text-ink-primary hover:border-ink-primary'
              )}
            >
              <Heart className={cn('h-4 w-4', wishlisted && 'fill-current')} aria-hidden="true" />
              <span className="hidden sm:inline">{wishlisted ? 'Wishlisted' : 'Wishlist'}</span>
            </button>
          </div>

          {currentCartQtyForVariant > 0 && (
            <p className="mt-2.5 text-xs text-ink-secondary">
              You currently have{' '}
              <span className="font-bold text-ink-primary">{currentCartQtyForVariant}</span> unit(s)
              of this variant in your bag.
            </p>
          )}

          {isOutOfStock && activeVariant && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!alertEmail.trim()) return;
                setAlertSubmitting(true);
                setAlertStatus('');
                try {
                  await apiRequest(`/products/${encodeURIComponent(product.slug)}/stock-alerts`, {
                    method: 'POST',
                    body: { email: alertEmail.trim(), sku: activeVariant.sku },
                  });
                  setAlertStatus('Saved! We will notify you once this SKU is restocked.');
                  setAlertEmail('');
                } catch (err) {
                  setAlertStatus(err.message || 'Unable to register restock alert.');
                } finally {
                  setAlertSubmitting(false);
                }
              }}
              className="mt-4 rounded-2xl border border-accent-yellowSoft bg-accent-yellowLight/50 p-4"
            >
              <p className="font-heading text-xs font-bold uppercase tracking-wider text-ink-primary">
                Notify Me When Back in Stock ({activeVariant.flavour})
              </p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  type="email"
                  required
                  value={alertEmail}
                  onChange={(e) => setAlertEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="flex-1 rounded-xl border border-line bg-surface-primary px-3 py-2 text-xs outline-none focus:border-ink-primary"
                />
                <button
                  type="submit"
                  disabled={alertSubmitting}
                  className="rounded-xl bg-surface-dark px-4 py-2 text-xs font-bold text-accent-yellow hover:bg-black disabled:opacity-60"
                >
                  {alertSubmitting ? 'Saving...' : 'Notify Me'}
                </button>
              </div>
              {alertStatus && (
                <p className="mt-2 text-xs font-semibold text-ink-primary">{alertStatus}</p>
              )}
            </form>
          )}

          {cartFeedback && (
            <Alert
              variant={cartFeedback.type === 'success' ? 'success' : 'error'}
              className="mt-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{cartFeedback.message}</span>
                {cartFeedback.type === 'success' && (
                  <Link
                    to="/cart"
                    className="font-bold text-ink-primary underline hover:text-[#B45309]"
                  >
                    View Cart →
                  </Link>
                )}
              </div>
            </Alert>
          )}

          {/* Delivery Information for India */}
          <Card tone="muted" className="mt-6 p-4">
            <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-ink-primary">
              Delivery & Packaging Information (India)
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 text-xs text-ink-secondary">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-ink-primary" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink-primary">Pan-India Dispatch</p>
                  <p>Ships from Bengaluru fulfillment hub with standard metro & Tier-2/3 tracking.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-ink-secondary">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-ink-primary"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold text-ink-primary">Original Sealed Packaging</p>
                  <p>Verify neck seal, batch code, and FSSAI import sticker on delivery.</p>
                </div>
              </div>
            </div>
            <Link
              to="/shipping-returns"
              className="mt-3 inline-block text-xs font-semibold text-ink-primary underline hover:text-[#B45309]"
            >
              Read Shipping & Returns Policy →
            </Link>
          </Card>
        </MotionDiv>
      </div>

      {/* Sections Below Main Fold */}
      <ProductDetailSections
        product={product}
        activeVariant={activeVariant}
        relatedProducts={relatedProducts}
        relatedLoading={relatedLoading}
      />
    </div>
  );
}
