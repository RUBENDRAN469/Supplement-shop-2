import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart, ShoppingBag } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import ProductImage from '@/components/common/ProductImage';
import { Badge, PriceDisplay } from '@/components/ui';
import { useStore } from '@/hooks/useStore';
import { getDiscountPercent, getPrimaryProductImage } from '@/utils/formatters';
import { cn } from '@/utils/cn';

const MotionArticle = motion.article;

export default function ProductCard({ product }) {
  const variants = product.variants || [];
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [justAdded, setJustAdded] = useState(false);
  const [stockNotice, setStockNotice] = useState('');
  const prefersReducedMotion = useReducedMotion();

  const activeVariant = variants[selectedIdx] || variants[0];
  const displayImage = getPrimaryProductImage(product, activeVariant);
  const discount = getDiscountPercent(activeVariant?.mrpInr, activeVariant?.priceInr);

  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const wishlisted = isWishlisted(product.slug);

  const stockCount = Number(activeVariant?.stock ?? 0);

  const handleAdd = () => {
    if (!activeVariant || stockCount <= 0) return;
    const result = addToCart(product, activeVariant, 1);
    if (result && result.ok === false) {
      setStockNotice(result.error);
      window.setTimeout(() => setStockNotice(''), 2200);
      return;
    }
    setStockNotice('');
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
      <MotionArticle
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.24 }}
      className="group flex h-full flex-col rounded-2xl border border-line bg-surface-primary p-3.5 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-yellow hover:shadow-md"
    >
      <div className="relative">
        <Link to={`/products/${product.slug}`} className="block">
          <ProductImage
            src={displayImage.url}
            alt={displayImage.alt || product.name}
            isPlaceholder={displayImage.isPlaceholder}
            preset="card"
            tone="light"
            aspectRatio="aspect-square"
            className="p-2.5 sm:p-4"
            imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        {discount > 0 && (
          <Badge variant="yellow" className="absolute left-2.5 top-2.5 sm:left-3 sm:top-3 shadow-sm">
            {discount}% OFF
          </Badge>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={
            wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`
          }
          className={cn(
            'absolute right-2.5 top-2.5 sm:right-3 sm:top-3 inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border shadow-sm transition-colors',
            wishlisted
              ? 'border-accent-yellow bg-accent-yellow text-ink-primary'
              : 'border-line bg-surface-primary text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
          )}
        >
          <Heart className={cn('h-4 w-4', wishlisted && 'fill-current')} />
        </button>
      </div>

      <div className="mt-4 flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
          <Link
            to={`/brands/${product.brand?.slug}`}
            className="truncate font-bold uppercase tracking-wider text-ink-primary hover:text-accent-yellow transition-colors"
          >
            {product.brand?.name}
          </Link>
          <Link
            to={`/categories/${product.category?.slug}`}
            className="shrink-0 max-w-[48%] truncate font-medium text-ink-secondary hover:text-ink-primary"
          >
            {product.category?.name}
          </Link>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="mt-2 min-h-[2.5rem] sm:min-h-[2.75rem] font-heading text-sm sm:text-base font-bold leading-snug text-ink-primary transition-colors group-hover:text-[#B45309] line-clamp-2"
        >
          {product.name}
        </Link>

        {variants.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {variants.map((variant, idx) => {
              const isSelected = idx === selectedIdx;
              return (
                <button
                  key={variant.sku}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={cn(
                    'rounded-lg border px-2 py-1 text-[11px] font-medium leading-tight transition-colors',
                    isSelected
                      ? 'border-accent-yellow bg-accent-yellowLight font-semibold text-ink-primary'
                      : 'border-line bg-surface-secondary text-ink-secondary hover:border-ink-primary/40 hover:text-ink-primary'
                  )}
                >
                  {variant.flavour} · {variant.sizeLabel}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-auto pt-3.5">
          {!product.isDetailsVerified && (
            <p className="mb-2.5 text-[10px] font-medium uppercase tracking-wider text-ink-secondary">
              Verify full label on physical packaging
            </p>
          )}

          <div className="flex flex-wrap items-end justify-between gap-2.5 border-t border-line pt-3.5">
            <PriceDisplay
              priceInr={activeVariant?.priceInr}
              mrpInr={activeVariant?.mrpInr}
              stock={stockCount}
              showDiscountBadge={false}
              showStockLabel
            />

            <button
              type="button"
              disabled={!activeVariant || stockCount <= 0}
              onClick={handleAdd}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-accent-yellow px-3.5 py-2 text-xs font-bold text-ink-primary shadow-sm transition-colors hover:bg-[#CA9A06] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {justAdded ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Added
                </>
              ) : stockCount <= 0 ? (
                'Out of Stock'
              ) : (
                <>
                  <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </>
              )}
            </button>
          </div>
          {stockNotice && (
            <p role="status" className="mt-2 text-[11px] font-medium text-red-600">
              {stockNotice}
            </p>
          )}
        </div>
      </div>
    </MotionArticle>
  );
}
