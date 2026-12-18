import { useEffect, useState } from 'react';
import { fetchBrands, fetchCategories } from '@/services/catalogService';
import CatalogBrowser from '@/components/product/CatalogBrowser';
import { Badge } from '@/components/ui';
import { useCatalogQuery } from '@/hooks/useCatalogQuery';
import { usePageSeo } from '@/hooks/usePageSeo';

export default function SearchResultsPage() {
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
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
  } = useCatalogQuery({
    queryParamKey: 'q',
  });

  usePageSeo({
    title: filters.search ? `Search: ${filters.search}` : 'Search Supplements',
    description:
      'Search across authentic sports nutrition products, brands, categories, packaging types, flavours, and pack sizes.',
    canonicalPath: '/search',
  });

  useEffect(() => {
    Promise.all([fetchCategories(), fetchBrands()])
      .then(([cats, brandList]) => {
        setCategories(cats);
        setBrands(brandList);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Badge variant="soft">Advanced Search</Badge>
        <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
          {filters.search ? `Results for “${filters.search}”` : 'Search Supplements'}
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Search by product name, brand, category, product type, or flavour, and refine using
          combined filters.
        </p>
      </div>

      <CatalogBrowser
        filters={filters}
        onChange={setFilters}
        onReset={resetFilters}
        onRetry={retry}
        categories={categories}
        brands={brands}
        products={products}
        meta={meta}
        loading={loading}
        error={error}
        priceError={priceError}
        emptyTitle={`No supplements matched ${filters.search ? `“${filters.search}”` : 'your search query'}.`}
        emptyDescription="Try searching for Whey, Creatine, ISO 100, Anabolic Mass, tub, or explore a suggested category below."
      />
    </div>
  );
}
