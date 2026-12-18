import { formatInr } from '@/utils/formatters';
import { cn } from '@/utils/cn';

export default function ProductVariantSelector({
  variants = [],
  selectedIndex = 0,
  onSelectIndex,
}) {
  if (!variants.length) return null;

  const activeVariant = variants[selectedIndex] || variants[0];
  const uniqueFlavours = Array.from(new Set(variants.map((v) => v.flavour).filter(Boolean)));
  const uniqueSizes = Array.from(new Set(variants.map((v) => v.sizeLabel).filter(Boolean)));

  const handleSelectFlavour = (flavour) => {
    const exactMatchIdx = variants.findIndex(
      (v) => v.flavour === flavour && v.sizeLabel === activeVariant?.sizeLabel
    );
    if (exactMatchIdx >= 0) {
      onSelectIndex(exactMatchIdx);
      return;
    }
    const firstFlavourIdx = variants.findIndex((v) => v.flavour === flavour);
    if (firstFlavourIdx >= 0) {
      onSelectIndex(firstFlavourIdx);
    }
  };

  const handleSelectSize = (sizeLabel) => {
    const exactMatchIdx = variants.findIndex(
      (v) => v.sizeLabel === sizeLabel && v.flavour === activeVariant?.flavour
    );
    if (exactMatchIdx >= 0) {
      onSelectIndex(exactMatchIdx);
      return;
    }
    const firstSizeIdx = variants.findIndex((v) => v.sizeLabel === sizeLabel);
    if (firstSizeIdx >= 0) {
      onSelectIndex(firstSizeIdx);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold uppercase tracking-wider text-ink-primary">
          Variant Options
        </span>
        <span className="rounded-md bg-surface-secondary px-2 py-0.5 font-mono font-semibold text-ink-secondary">
          SKU: {activeVariant?.sku}
        </span>
      </div>

      {/* Flavour Selector */}
      <div>
        <p className="text-xs font-semibold text-ink-secondary">
          Flavour:{' '}
          <span className="font-bold text-ink-primary">{activeVariant?.flavour}</span>
        </p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Select Flavour">
          {uniqueFlavours.map((flavour) => {
            const isSelected = activeVariant?.flavour === flavour;
            const hasInStock = variants.some(
              (v) => v.flavour === flavour && Number(v.stock ?? 0) > 0
            );
            return (
              <button
                key={flavour}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectFlavour(flavour)}
                className={cn(
                  'rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all',
                  isSelected
                    ? 'border-accent-yellow bg-accent-yellowLight font-bold text-ink-primary shadow-sm'
                    : 'border-line bg-surface-primary text-ink-primary hover:border-ink-primary/50 hover:bg-surface-secondary',
                  !hasInStock && !isSelected && 'opacity-60'
                )}
              >
                {flavour}
                {!hasInStock && ' (Out of stock)'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Size / Weight Selector */}
      <div>
        <p className="text-xs font-semibold text-ink-secondary">
          Size / Weight:{' '}
          <span className="font-bold text-ink-primary">{activeVariant?.sizeLabel}</span>
        </p>
        <div
          className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2"
          role="radiogroup"
          aria-label="Select Pack Size"
        >
          {uniqueSizes.map((sizeLabel) => {
            const pairedVariant = variants.find(
              (v) => v.sizeLabel === sizeLabel && v.flavour === activeVariant?.flavour
            );
            const fallbackVariant =
              pairedVariant || variants.find((v) => v.sizeLabel === sizeLabel);
            const isSelected = activeVariant?.sizeLabel === sizeLabel;
            const stock = Number(fallbackVariant?.stock ?? 0);

            return (
              <button
                key={sizeLabel}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectSize(sizeLabel)}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all',
                  isSelected
                    ? 'border-accent-yellow bg-accent-yellowLight shadow-sm'
                    : 'border-line bg-surface-primary hover:border-ink-primary/50 hover:bg-surface-secondary'
                )}
              >
                <div>
                  <p className="text-xs font-bold text-ink-primary">{sizeLabel}</p>
                  <p className="text-[11px] text-ink-secondary">
                    {!pairedVariant
                      ? `Switches to ${fallbackVariant?.flavour}`
                      : stock > 0
                        ? `${stock} in stock`
                        : 'Out of stock'}
                  </p>
                </div>
                <span className="font-heading text-sm font-bold text-ink-primary">
                  {formatInr(fallbackVariant?.priceInr)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
