import Badge from '@/components/ui/Badge';
import { formatInr, getDiscountPercent } from '@/utils/formatters';
import { cn } from '@/utils/cn';

export default function PriceDisplay({
  priceInr,
  mrpInr,
  stock,
  size = 'md',
  showDiscountBadge = true,
  showStockLabel = false,
  className,
}) {
  const discount = getDiscountPercent(mrpInr, priceInr);
  const stockCount = Number(stock ?? 0);
  const stockText =
    stockCount <= 0
      ? 'Out of Stock'
      : stockCount <= 10
        ? `Low Stock (${stockCount} left)`
        : 'In Stock';

  return (
    <div className={cn(className)}>
      <div className="flex flex-wrap items-baseline gap-2.5">
        <span
          className={cn(
            'font-heading font-bold text-ink-primary',
            size === 'lg' ? 'text-3xl' : 'text-lg'
          )}
        >
          {formatInr(priceInr)}
        </span>
        {mrpInr > priceInr && (
          <span
            className={cn(
              'text-ink-secondary line-through',
              size === 'lg' ? 'text-base' : 'text-xs'
            )}
          >
            {formatInr(mrpInr)}
          </span>
        )}
        {showDiscountBadge && discount > 0 && (
          <Badge variant="yellow">Save {discount}%</Badge>
        )}
      </div>

      {showStockLabel && stock !== undefined && (
        <p
          className={cn(
            'mt-0.5 text-[11px] font-medium',
            stockCount <= 0 ? 'text-red-600' : 'text-ink-secondary'
          )}
        >
          {stockText}
        </p>
      )}
    </div>
  );
}
