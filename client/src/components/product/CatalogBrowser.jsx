import { useCallback, useEffect, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import ProductCard from '@/components/product/ProductCard';
import Pagination from '@/components/common/Pagination';
import FilterControlsBody from '@/components/product/FilterControlsBody';
import SearchAutocomplete from '@/components/product/SearchAutocomplete';
import {
  buildActiveFilterPills,
  getCatalogSortOptions,
  PRODUCT_SIDEBAR_GRID_CLASSES,
} from '@/utils/catalogFilters';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ProductGridSkeleton,
  Select,
} from '@/components/ui';

const MotionDiv = motion.div;

export default function CatalogBrowser({
  filters,
  onChange,
  onReset,
  onRetry,
  categories = [],
  brands = [],
  products = [],
  meta,
  loading = false,
  error = '',
  priceError = '',
  emptyTitle = 'No supplements matched your filters.',
  emptyDescription = 'Try clearing filters or selecting a popular supplement category below.',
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

  const facets = meta?.facets || { flavours: [], sizes: [], hasCreationDates: false, hasRatings: false };
  const activePills = buildActiveFilterPills(filters, {
    categories,
    brands,
    showCategory: true,
    showBrand: true,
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

  const handlePageChange = (nextPage) => {
    onChange({ ...filters, page: nextPage });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <div className="space-y-6">
      {/* Top Search & Sort Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-secondary p-4 sm:flex-row sm:items-center">
        <SearchAutocomplete
          value={filters.search}
          onCommitSearch={handleCommitSearch}
          onSelectCategory={(catSlug) => update({ category: catSlug })}
          onSelectBrand={(brandSlug) => update({ brand: brandSlug })}
          onSelectFlavour={(flv) => update({ flavour: flv })}
        />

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

      {/* Main Split: Desktop Sidebar (lg+) + Responsive Grid */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Desktop Filter Sidebar */}
        <aside aria-label="Catalog filters" className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 rounded-2xl border border-line bg-surface-secondary p-5">
            <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
              <span className="inline-flex items-center gap-2 font-heading text-sm font-bold text-ink-primary">
                <SlidersHorizontal className="h-4 w-4 text-accent-yellow" aria-hidden="true" />
                Filters
              </span>
              {activePills.length > 0 && (
                <button
                  type="button"
                  onClick={onReset}
                  className="text-xs font-bold text-ink-primary underline hover:text-[#B45309]"
                >
                  Clear all
                </button>
              )}
            </div>

            <FilterControlsBody
              filters={filters}
              update={update}
              categories={categories}
              brands={brands}
              flavours={facets.flavours || []}
              sizes={facets.sizes || []}
              layout="sidebar"
              priceError={priceError}
            />
          </div>
        </aside>

        {/* Results Column */}
        <div className="lg:col-span-9">
          {/* Active Filter Chips + Results Count */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-ink-secondary">
            <span>
              Showing{' '}
              <strong className="font-bold text-ink-primary">{meta?.total ?? products.length}</strong>{' '}
              {(meta?.total ?? products.length) === 1 ? 'product' : 'products'}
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

          {priceError ? (
            <Alert variant="warning" title="Adjust price range filter">
              {priceError}
            </Alert>
          ) : error ? (
            <Alert variant="error" title="Could not load supplement results">
              <p>{error}</p>
              <Button type="button" variant="secondary" size="sm" onClick={onRetry} className="mt-3">
                Try Again
              </Button>
            </Alert>
          ) : loading ? (
            <ProductGridSkeleton count={6} variant="sidebar" />
          ) : products.length === 0 ? (
            <div className="space-y-6">
              <EmptyState
                icon={Search}
                title={emptyTitle}
                description={emptyDescription}
                actionLabel="Clear All Filters"
                onAction={onReset}
              />

              {(categories.length > 0 || brands.length > 0) && (
                <Card tone="muted" className="p-5">
                  <p className="font-heading text-sm font-bold text-ink-primary">
                    Explore Popular Supplement Categories & Brands
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {categories.slice(0, 6).map((cat) => (
                      <button
                        key={cat.slug}
                        type="button"
                        onClick={() => onChange({ ...filters, search: '', category: cat.slug, page: 1 })}
                        className="rounded-full border border-line bg-surface-primary px-3 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:border-accent-yellow hover:bg-accent-yellowLight"
                      >
                        {cat.name}
                      </button>
                    ))}
                    {brands.slice(0, 5).map((b) => (
                      <button
                        key={b.slug}
                        type="button"
                        onClick={() => onChange({ ...filters, search: '', brand: b.slug, page: 1 })}
                        className="rounded-full border border-line bg-surface-primary px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-ink-primary hover:text-ink-primary"
                      >
                        {b.name}
                      </button>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          ) : (
            <>
              <MotionDiv
                key={`${meta?.page}-${filters.sort}-${filters.category}-${filters.brand}-${filters.search}`}
                initial={prefersReducedMotion ? false : { opacity: 0.6 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
                className={`py-1 ${PRODUCT_SIDEBAR_GRID_CLASSES}`}
              >
                {products.map((product) => (
                  <ProductCard key={product.slug} product={product} />
                ))}
              </MotionDiv>

              <Pagination
                page={meta?.page || 1}
                totalPages={meta?.totalPages || 1}
                onPageChange={handlePageChange}
              />
            </>
          )}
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
                  Show {meta?.total ?? products.length} Results
                </Button>
              </div>
            </MotionDiv>
          </MotionDiv>
        )}
      </AnimatePresence>
    </div>
  );
}
