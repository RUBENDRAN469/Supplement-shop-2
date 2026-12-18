import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import {
  fetchBrandBySlug,
  fetchBrands,
  fetchCategories,
  fetchProducts,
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
import { getPrimaryProductImage } from '@/utils/formatters';
import { cn } from '@/utils/cn';

function BrandDirectory() {
  usePageSeo({
    title: 'Brand Collections',
    description:
      'Shop genuine sports nutrition brands including Optimum Nutrition, MuscleTech, Dymatize, One Science Nutrition, Myprotein, GNC, and Isopure.',
    canonicalPath: '/brands',
  });
  const [brands, setBrands] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const retry = useCallback(() => setReloadNonce((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([fetchBrands(), fetchProducts({ limit: 48 })])
      .then(([brandList, prodRes]) => {
        if (!active) return;
        setBrands(brandList);
        setAllProducts(prodRes.items);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to load brand collections.');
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
        items={[{ label: 'Home', to: '/' }, { label: 'Brands' }]}
        className="mb-4"
      />
      <Badge variant="soft">Multi-Brand Storefront</Badge>
      <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
        Brand Collections
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-secondary">
        Shop established international and Indian sports nutrition brands with authentic product
        packaging across every category.
      </p>

      {error ? (
        <Alert variant="error" title="Could not load brand collections" className="mt-8">
          <p>{error}</p>
          <Button type="button" variant="secondary" size="sm" onClick={retry} className="mt-3">
            Try Again
          </Button>
        </Alert>
      ) : loading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-2xl border border-line bg-surface-secondary"
            />
          ))}
        </div>
      ) : brands.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No active brand collections available."
          description="Browse all supplements in our store catalogue."
          className="mt-10"
        />
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {brands.map((brand) => {
            const previewProducts = allProducts
              .filter((p) => p.brand?.slug === brand.slug)
              .slice(0, 2);

            return (
              <Link
                key={brand.slug}
                to={`/brands/${brand.slug}`}
                className="group flex flex-col rounded-2xl border border-line bg-surface-primary p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-accent-yellow hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading text-xl font-bold text-ink-primary group-hover:text-[#B45309]">
                    {brand.name}
                  </h2>
                  <Badge variant="neutral">{brand.countryOfOrigin}</Badge>
                </div>
                <p className="mt-2 text-xs text-ink-secondary line-clamp-2">
                  {brand.description}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  {previewProducts.map((prod) => {
                    const img = getPrimaryProductImage(prod, prod.variants?.[0]);
                    return (
                      <ProductImage
                        key={prod.slug}
                        src={img.url}
                        alt={img.alt || prod.name}
                        preset="card"
                        tone="light"
                      />
                    );
                  })}
                </div>

                <p className="mt-4 text-xs font-bold text-ink-primary group-hover:text-[#B45309]">
                  Explore {brand.productCount}{' '}
                  {brand.productCount === 1 ? 'product' : 'products'} →
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BrandCollection({ slug }) {
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeBrand, setActiveBrand] = useState(null);
  const [metaError, setMetaError] = useState('');
  const [metaLoading, setMetaLoading] = useState(true);

  usePageSeo({
    title: activeBrand ? `${activeBrand.name} Supplements` : 'Brand Collection',
    description: activeBrand?.description || 'Shop authentic supplements from this brand.',
    canonicalPath: `/brands/${slug}`,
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
  } = useCatalogQuery({ fixedBrand: slug });

  useEffect(() => {
    let active = true;
    setMetaLoading(true);
    setMetaError('');

    Promise.all([fetchBrands(), fetchCategories(), fetchBrandBySlug(slug)])
      .then(([brandList, categoryList, brandDetail]) => {
        if (!active) return;
        setBrands(brandList);
        setCategories(categoryList);
        setActiveBrand(brandDetail);
      })
      .catch((err) => {
        if (!active) return;
        setActiveBrand(null);
        setMetaError(err?.message || 'Unable to load this brand collection.');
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
          { label: 'Brands', to: '/brands' },
          { label: activeBrand?.name || slug },
        ]}
        className="mb-4"
      />

      {brands.length > 0 && (
        <div className="flex flex-wrap gap-2 pb-6">
          {brands.map((brand) => (
            <Link
              key={brand.slug}
              to={`/brands/${brand.slug}`}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                brand.slug === slug
                  ? 'border-accent-yellow bg-accent-yellow text-ink-primary'
                  : 'border-line bg-surface-secondary text-ink-secondary hover:border-ink-primary hover:text-ink-primary'
              )}
            >
              {brand.name}
            </Link>
          ))}
        </div>
      )}

      {metaError ? (
        <Alert variant="error" title="Brand collection unavailable" className="mb-8">
          <p>{metaError}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/brands">
              <Button type="button" variant="secondary" size="sm">
                View All Brands
              </Button>
            </Link>
            <Link to="/shop">
              <Button type="button" variant="primary" size="sm">
                Shop All Supplements
              </Button>
            </Link>
          </div>
        </Alert>
      ) : activeBrand ? (
        <div className="mb-8 rounded-3xl border border-line bg-surface-secondary p-6 sm:p-8">
          <Badge variant="yellow">Brand Collection · {activeBrand.countryOfOrigin}</Badge>
          <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary">
            {activeBrand.name}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-ink-secondary">{activeBrand.description}</p>
        </div>
      ) : metaLoading ? (
        <div className="mb-8 h-36 animate-pulse rounded-3xl border border-line bg-surface-secondary" />
      ) : null}

      {!metaError && (
        <>
          <CatalogToolbar
            filters={filters}
            onChange={setFilters}
            onReset={resetFilters}
            categories={categories}
            facets={meta.facets}
            totalResults={meta.total}
            showBrand={false}
            priceError={priceError}
          />

          {error ? (
            <Alert variant="error" title="Could not load brand products" className="mt-8">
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
              title="No products matched your brand filters."
              description="Try clearing category, flavour, pack size, or price filters to view every product from this brand."
              actionLabel="Reset Brand Filters"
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

export default function BrandsPage() {
  const { slug } = useParams();
  if (!slug) return <BrandDirectory />;
  return <BrandCollection key={slug} slug={slug} />;
}
