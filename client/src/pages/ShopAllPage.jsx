import { useEffect, useState } from 'react';
import { fetchBrands, fetchCategories } from '@/services/catalogService';
import CatalogBrowser from '@/components/product/CatalogBrowser';
import { Badge } from '@/components/ui';
import { useCatalogQuery } from '@/hooks/useCatalogQuery';
import { usePageSeo } from '@/hooks/usePageSeo';

export default function ShopAllPage() {
  usePageSeo({
    title: 'Shop All Supplements',
    description:
      'Browse all genuine whey protein, creatine, pre-workout, mass gainer, multivitamin, and omega-3 supplements with category, brand, flavour, size, and price filters.',
    canonicalPath: '/shop',
  });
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
  } = useCatalogQuery();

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
        <Badge variant="soft">Full Catalogue</Badge>
        <h1 className="mt-2 font-heading text-3xl font-bold text-ink-primary sm:text-4xl">
          Shop All Supplements
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Search across genuine brands, categories, product types, flavours, sizes, and price
          ranges.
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
        emptyTitle="No supplements matched your active filter selection."
        emptyDescription="Try adjusting or clearing one of your active filters, or explore a popular category below."
      />
    </div>
  );
}
