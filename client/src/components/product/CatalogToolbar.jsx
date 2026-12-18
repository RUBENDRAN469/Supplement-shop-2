import { useCallback, useEffect, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Button, Select } from '@/components/ui';
import FilterControlsBody from '@/components/product/FilterControlsBody';
import SearchAutocomplete from '@/components/product/SearchAutocomplete';
import {
  buildActiveFilterPills,
  getCatalogSortOptions,
} from '@/utils/catalogFilters';

const MotionDiv = motion.div;

export default function CatalogToolbar({
  filters,
  onChange,
  onReset,
  categories = [],
  brands = [],
  facets = { flavours: [], sizes: [], hasCreationDates: false, hasRatings: false },
  totalResults = 0,
  showSearch = true,
  showCategory = true,
  showBrand = true,
  priceError = '',
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const activePills = buildActiveFilterPills(filters, {
    categories,
    brands,
    showCategory,
    showBrand,
  });
  const sortOptions = getCatalogSortOptions(facets);

  const update = useCallback(
    (patch) => onChange({ ...filters, ...patch, page: 1 }),
    [filters, onChange]
  );

  const handleCommitSearch = useCallback(
    (term) => {
      if (term !== filters.search) {
        onChange({ ...filters, search: term, page: 1 });
      }
    },
    [filters, onChange]
  );

  return (
    <div className="space-y-4">
      <div className="space-y-4 rounded-2xl border border-line bg-surface-secondary p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {showSearch && (
            <SearchAutocomplete
              value={filters.search}
              onCommitSearch={handleCommitSearch}
              onSelectCategory={(catSlug) => showCategory && update({ category: catSlug })}
              onSelectBrand={(brandSlug) => showBrand && update({ brand: brandSlug })}
              onSelectFlavour={(flv) => update({ flavour: flv })}
            />
          )}

          <div className="flex items-center gap-2.5 sm:ml-auto">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters{activePills.length > 0 ? ` (${activePills.length})` : ''}
            </Button>

            <div className="w-full sm:w-52">
              <Select
                aria-label="Sort products"
                value={filters.sort}
                onChange={(e) => update({ sort: e.target.value })}
                options={sortOptions}
                selectClassName="font-medium"
              />
            </div>
          </div>
        </div>

        {/* Desktop Inline Filters */}
        <div className="hidden border-t border-line pt-4 lg:block">
          <FilterControlsBody
            filters={filters}
            update={update}
            categories={categories}
            brands={brands}
            flavours={facets.flavours || []}
            sizes={facets.sizes || []}
            showCategory={showCategory}
            showBrand={showBrand}
            layout="inline"
            priceError={priceError}
          />
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <MotionDiv
            role="dialog"
            aria-modal="true"
            aria-label="Filter supplements"
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 z-50 flex justify-end bg-surface-dark/60 backdrop-blur-sm lg:hidden"
          >
            <MotionDiv
              initial={prefersReducedMotion ? false : { x: '100%' }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? undefined : { x: '100%' }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-sm flex-col bg-surface-primary shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <span className="font-heading text-base font-bold text-ink-primary">
                  Filter Supplements
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close filters"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface-secondary text-ink-primary"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                <FilterControlsBody
                  filters={filters}
                  update={update}
                  categories={categories}
                  brands={brands}
                  flavours={facets.flavours || []}
                  sizes={facets.sizes || []}
                  showCategory={showCategory}
                  showBrand={showBrand}
                  layout="drawer"
                  priceError={priceError}
                />
              </div>

              <div className="flex items-center gap-3 border-t border-line p-4">
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => {
                    onReset();
                    setDrawerOpen(false);
                  }}
                  className="flex-1"
                >
                  Reset
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setDrawerOpen(false)}
                  className="flex-1"
                >
                  Show {totalResults} Results
                </Button>
              </div>
            </MotionDiv>
          </MotionDiv>
        )}
      </AnimatePresence>

      {/* Active Filter Chips + Result Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-ink-secondary">
        <span>
          Showing {totalResults} {totalResults === 1 ? 'product' : 'products'}
        </span>

        {activePills.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {activePills.map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => update({ [pill.key]: '' })}
                className="inline-flex items-center gap-1 rounded-full border border-accent-yellowSoft bg-accent-yellowLight px-2.5 py-1 text-[11px] font-semibold text-ink-primary hover:bg-accent-yellowSoft"
              >
                {pill.label}
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={onReset}
              className="font-bold text-ink-primary underline hover:text-[#B45309]"
            >
              Clear all
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
