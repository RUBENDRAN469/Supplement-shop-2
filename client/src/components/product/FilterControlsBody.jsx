import { SlidersHorizontal } from 'lucide-react';
import { Select } from '@/components/ui';
import { cn } from '@/utils/cn';

const PRICE_PRESETS = [
  { label: 'All Prices', min: '', max: '' },
  { label: 'Under ₹1,500', min: '', max: '1500' },
  { label: '₹1,500 – ₹4,000', min: '1500', max: '4000' },
  { label: '₹4,000 – ₹8,000', min: '4000', max: '8000' },
  { label: '₹8,000+', min: '8000', max: '' },
];

export default function FilterControlsBody({
  filters,
  update,
  categories = [],
  brands = [],
  flavours = [],
  sizes = [],
  showCategory = true,
  showBrand = true,
  layout = 'inline',
  priceError = '',
}) {
  const isVertical = layout === 'sidebar' || layout === 'drawer';

  return (
    <div className={cn('space-y-5', !isVertical && 'space-y-4')}>
      <div
        className={cn(
          'grid gap-3',
          isVertical ? 'grid-cols-1' : 'sm:grid-cols-2 lg:grid-cols-4'
        )}
      >
        {showCategory && (
          <div>
            <label
              htmlFor={`filter-category-${layout}`}
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink-secondary"
            >
              Category
            </label>
            <Select
              id={`filter-category-${layout}`}
              aria-label="Filter by category"
              value={filters.category}
              onChange={(e) => update({ category: e.target.value })}
              placeholder="All Categories"
              options={categories.map((cat) => ({
                value: cat.slug,
                label: cat.productCount ? `${cat.name} (${cat.productCount})` : cat.name,
              }))}
            />
          </div>
        )}

        {showBrand && (
          <div>
            <label
              htmlFor={`filter-brand-${layout}`}
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink-secondary"
            >
              Brand
            </label>
            <Select
              id={`filter-brand-${layout}`}
              aria-label="Filter by brand"
              value={filters.brand}
              onChange={(e) => update({ brand: e.target.value })}
              placeholder="All Brands"
              options={brands.map((brand) => ({
                value: brand.slug,
                label: `${brand.name} (${brand.productCount})`,
              }))}
            />
          </div>
        )}

        <div>
          <label
            htmlFor={`filter-flavour-${layout}`}
            className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink-secondary"
          >
            Flavour
          </label>
          <Select
            id={`filter-flavour-${layout}`}
            aria-label="Filter by flavour"
            value={filters.flavour}
            onChange={(e) => update({ flavour: e.target.value })}
            placeholder="All Flavours"
            options={flavours.map((flv) => ({ value: flv, label: flv }))}
          />
        </div>

        <div>
          <label
            htmlFor={`filter-size-${layout}`}
            className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink-secondary"
          >
            Weight / Pack Size
          </label>
          <Select
            id={`filter-size-${layout}`}
            aria-label="Filter by weight or size"
            value={filters.size}
            onChange={(e) => update({ size: e.target.value })}
            placeholder="All Weights / Sizes"
            options={sizes.map((sz) => ({ value: sz, label: sz }))}
          />
        </div>
      </div>

      {/* Price Range */}
      <div
        className={cn(
          'border-t border-line pt-4',
          isVertical ? 'space-y-3' : 'flex flex-wrap items-center justify-between gap-3 pt-3'
        )}
      >
        <div className={cn(isVertical ? 'space-y-2.5' : 'flex flex-wrap items-center gap-2')}>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Price Range (INR)
          </span>

          <div className="flex flex-wrap gap-1.5">
            {PRICE_PRESETS.map((preset) => {
              const isSelected =
                String(filters.minPrice || '') === preset.min &&
                String(filters.maxPrice || '') === preset.max;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => update({ minPrice: preset.min, maxPrice: preset.max })}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors',
                    isSelected
                      ? 'border-accent-yellow bg-accent-yellow text-ink-primary'
                      : 'border-line bg-surface-primary text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min="0"
              placeholder="Min ₹"
              aria-label="Minimum price in INR"
              value={filters.minPrice}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '' || Number(raw) >= 0) update({ minPrice: raw });
              }}
              className={cn(
                'w-full max-w-[110px] rounded-lg border bg-surface-primary px-2.5 py-1.5 text-xs text-ink-primary placeholder:text-ink-secondary focus:outline-none',
                priceError ? 'border-red-500' : 'border-line focus:border-accent-yellow'
              )}
            />
            <span className="text-xs text-ink-secondary">–</span>
            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              aria-label="Maximum price in INR"
              value={filters.maxPrice}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '' || Number(raw) >= 0) update({ maxPrice: raw });
              }}
              className={cn(
                'w-full max-w-[110px] rounded-lg border bg-surface-primary px-2.5 py-1.5 text-xs text-ink-primary placeholder:text-ink-secondary focus:outline-none',
                priceError ? 'border-red-500' : 'border-line focus:border-accent-yellow'
              )}
            />
          </div>

          {priceError && (
            <p role="alert" className="text-[11px] font-medium text-red-600">
              {priceError}
            </p>
          )}
        </div>

        {/* Availability & Offer Toggles */}
        <div
          className={cn(
            'flex flex-wrap items-center gap-2',
            isVertical && 'border-t border-line pt-4'
          )}
        >
          <button
            type="button"
            aria-pressed={filters.inStock === 'true'}
            onClick={() => update({ inStock: filters.inStock === 'true' ? '' : 'true' })}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
              filters.inStock === 'true'
                ? 'border-ink-primary bg-surface-dark text-surface-primary'
                : 'border-line bg-surface-primary text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
            )}
          >
            In Stock Only
          </button>
          <button
            type="button"
            aria-pressed={filters.discounted === 'true'}
            onClick={() => update({ discounted: filters.discounted === 'true' ? '' : 'true' })}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
              filters.discounted === 'true'
                ? 'border-accent-yellow bg-accent-yellowLight text-ink-primary'
                : 'border-line bg-surface-primary text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
            )}
          >
            Special Offers
          </button>
        </div>
      </div>
    </div>
  );
}
