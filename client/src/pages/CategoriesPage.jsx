import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import {
  fetchBrands,
  fetchCategories,
  fetchCategoryBySlug,
} from '@/services/catalogService';
import ProductImage from '@/components/common/ProductImage';
import ProductCard from '@/components/product/ProductCard';
import CatalogToolbar from '@/components/product/CatalogToolbar';
import Pagination from '@/components/common/Pagination';
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  EmptyState,
  ProductGridSkeleton,
} from '@/components/ui';
import { useCatalogQuery } from '@/hooks/useCatalogQuery';
import { usePageSeo } from '@/hooks/usePageSeo';
import { PRODUCT_GRID_CLASSES } from '@/utils/catalogFilters';
import { cn } from '@/utils/cn';

function CategoryDirectory() {
  usePageSeo({
    title: 'Supplement Categories',
    description:
      'Explore whey protein, whey isolate, plant protein, creatine monohydrate, mass gainers, pre-workouts, multivitamins, omega-3, and recovery supplements.',
    canonicalPath: '/categories',
  });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const retry = useCallback(() => setReloadNonce((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetchCategories()
      .then((cats) => {
        if (!active) return;
        setCategories(cats);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to load supplement categories.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadNonce]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[{ label: 'Home', to: '/' }, { label: 'Categories' }]}
        className="mb-4"
      />
      <Badge variant="soft">Categories</Badge>
      <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
        Supplement Categories
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-secondary">
        Browse every supported supplement category with authentic product photography and
        multi-brand offerings.
      </p>

      {error ? (
        <Alert variant="error" title="Could not load categories" className="mt-8">
          <p>{error}</p>
          <Button type="button" variant="secondary" size="sm" onClick={retry} className="mt-3">
            Try Again
          </Button>
        </Alert>
      ) : loading ? (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-80 animate-pulse rounded-2xl border border-line bg-surface-secondary"
            />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No supplement categories found."
          description="Check back soon or browse the full supplement catalogue."
          className="mt-10"
        />
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/categories/${cat.slug}`}
              className="group rounded-2xl border border-line bg-surface-primary p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent-yellow hover:shadow-md"
            >
              <ProductImage
                src={cat.image?.url}
                alt={cat.image?.alt || cat.name}
                preset="card"
                tone="light"
                imgClassName="transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="mt-4 flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-bold text-ink-primary group-hover:text-[#B45309]">
                  {cat.name}
                </h2>
                <Badge variant="soft">{cat.productCount}</Badge>
              </div>
              <p className="mt-1.5 text-xs text-ink-secondary line-clamp-2">{cat.description}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryCollection({ slug }) {
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [metaError, setMetaError] = useState('');
  const [metaLoading, setMetaLoading] = useState(true);

  usePageSeo({
    title: activeCategory?.name || 'Category Collection',
    description: activeCategory?.description || 'Browse authentic supplements in this category.',
    canonicalPath: `/categories/${slug}`,
  });

  const {
    filters,
    setFilters,
    resetFilters,
    retry,
    products,
    meta,
    loading,
    error,
    priceError,
  } = useCatalogQuery({ fixedCategory: slug });

  useEffect(() => {
    let active = true;
    setMetaLoading(true);
    setMetaError('');

    Promise.all([fetchCategories(), fetchBrands(), fetchCategoryBySlug(slug)])
      .then(([cats, brandList, categoryDetail]) => {
        if (!active) return;
        setCategories(cats);
        setBrands(brandList);
        setActiveCategory(categoryDetail);
      })
      .catch((err) => {
        if (!active) return;
        setActiveCategory(null);
        setMetaError(err?.message || 'Unable to load this supplement category.');
      })
      .finally(() => {
        if (active) setMetaLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Categories', to: '/categories' },
          { label: activeCategory?.name || slug },
        ]}
        className="mb-4"
      />

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2 pb-6">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/categories/${cat.slug}`}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                cat.slug === slug
                  ? 'border-accent-yellow bg-accent-yellow text-ink-primary'
                  : 'border-line bg-surface-secondary text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
              )}
            >
              {cat.name}
            </Link>
          ))}
        </div>
      )}

      {metaError ? (
        <Alert variant="error" title="Category unavailable" className="mb-8">
          <p>{metaError}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/categories">
              <Button type="button" variant="secondary" size="sm">
                View All Categories
              </Button>
            </Link>
            <Link to="/shop">
              <Button type="button" variant="primary" size="sm">
                Shop All Supplements
              </Button>
            </Link>
          </div>
        </Alert>
      ) : activeCategory ? (
        <div className="mb-8 grid items-center gap-6 rounded-3xl border border-accent-yellowSoft bg-accent-yellowLight p-6 sm:grid-cols-12 sm:p-8">
          <div className="sm:col-span-3 lg:col-span-2">
            <ProductImage
              src={activeCategory.image?.url}
              alt={activeCategory.image?.alt || activeCategory.name}
              preset="card"
              tone="white"
              loading="eager"
              fetchPriority="high"
            />
          </div>
          <div className="sm:col-span-9 lg:col-span-10">
            <Badge variant="dark">Category Collection</Badge>
            <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary">
              {activeCategory.name}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-secondary">
              {activeCategory.description}
            </p>
          </div>
        </div>
      ) : metaLoading ? (
        <div className="mb-8 h-40 animate-pulse rounded-3xl border border-line bg-surface-secondary" />
      ) : null}

      {!metaError && (
        <>
          <CatalogToolbar
            filters={filters}
            onChange={setFilters}
            onReset={resetFilters}
            brands={brands}
            facets={meta.facets}
            totalResults={meta.total}
            showCategory={false}
            priceError={priceError}
          />

          {error ? (
            <Alert variant="error" title="Could not load category products" className="mt-8">
              <p>{error}</p>
              <Button type="button" variant="secondary" size="sm" onClick={retry} className="mt-3">
                Try Again
              </Button>
            </Alert>
          ) : loading ? (
            <ProductGridSkeleton count={8} className="mt-8" />
          ) : products.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No products matched your category filters."
              description="Try clearing brand, flavour, pack size, or price filters to view every product in this category."
              actionLabel="Reset Category Filters"
              onAction={resetFilters}
              className="mt-10"
            />
          ) : (
            <>
              <div className={`mt-8 py-1 ${PRODUCT_GRID_CLASSES}`}>
                {products.map((product) => (
                  <ProductCard key={product.slug} product={product} />
                ))}
              </div>
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                onPageChange={(nextPage) => setFilters({ ...filters, page: nextPage })}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function CategoriesPage() {
  const { slug } = useParams();
  if (!slug) return <CategoryDirectory />;
  return <CategoryCollection key={slug} slug={slug} />;
}
