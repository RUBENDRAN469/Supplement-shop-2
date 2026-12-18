import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchProducts } from '@/services/catalogService';

const DEFAULT_LIMIT = 12;

export function useCatalogQuery({
  queryParamKey = 'search',
  fixedCategory = '',
  fixedBrand = '',
  enabled = true,
} = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: DEFAULT_LIMIT,
    total: 0,
    totalPages: 1,
    facets: { flavours: [], sizes: [], hasCreationDates: false, hasRatings: false },
  });
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const filters = useMemo(
    () => ({
      search: searchParams.get(queryParamKey) || searchParams.get('search') || '',
      category: fixedCategory || searchParams.get('category') || '',
      brand: fixedBrand || searchParams.get('brand') || '',
      flavour: searchParams.get('flavour') || '',
      size: searchParams.get('size') || '',
      minPrice: searchParams.get('minPrice') || '',
      maxPrice: searchParams.get('maxPrice') || '',
      inStock: searchParams.get('inStock') || '',
      discounted: searchParams.get('discounted') || '',
      sort: searchParams.get('sort') || 'featured',
      page: Math.max(1, Number(searchParams.get('page') || 1)),
    }),
    [searchParams, queryParamKey, fixedCategory, fixedBrand]
  );

  const priceError = useMemo(() => {
    if (filters.minPrice === '' || filters.maxPrice === '') return '';
    const min = Number(filters.minPrice);
    const max = Number(filters.maxPrice);
    if (Number.isNaN(min) || Number.isNaN(max) || min < 0 || max < 0) {
      return 'Price filters must be valid non-negative numbers.';
    }
    if (min > max) {
      return 'Minimum price cannot exceed maximum price.';
    }
    return '';
  }, [filters.minPrice, filters.maxPrice]);

  const setFilters = useCallback(
    (next) => {
      const params = new URLSearchParams();
      if (next.search) params.set(queryParamKey, next.search);
      if (next.category && !fixedCategory) params.set('category', next.category);
      if (next.brand && !fixedBrand) params.set('brand', next.brand);
      if (next.flavour) params.set('flavour', next.flavour);
      if (next.size) params.set('size', next.size);
      if (next.minPrice !== '' && next.minPrice !== undefined) params.set('minPrice', String(next.minPrice));
      if (next.maxPrice !== '' && next.maxPrice !== undefined) params.set('maxPrice', String(next.maxPrice));
      if (next.inStock) params.set('inStock', next.inStock);
      if (next.discounted) params.set('discounted', next.discounted);
      if (next.sort && next.sort !== 'featured') params.set('sort', next.sort);
      if (next.page && Number(next.page) > 1) params.set('page', String(next.page));
      setSearchParams(params);
    },
    [setSearchParams, queryParamKey, fixedCategory, fixedBrand]
  );

  const resetFilters = useCallback(() => {
    setSearchParams({});
  }, [setSearchParams]);

  const retry = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    if (priceError) {
      setLoading(false);
      setError('');
      return;
    }

    let active = true;
    setLoading(true);
    setError('');

    fetchProducts({ ...filters, limit: DEFAULT_LIMIT })
      .then((res) => {
        if (!active) return;
        setProducts(res.items);
        setMeta({
          page: res.meta?.page ?? 1,
          limit: res.meta?.limit ?? DEFAULT_LIMIT,
          total: res.meta?.total ?? res.items.length,
          totalPages: res.meta?.totalPages ?? 1,
          facets: res.meta?.facets || {
            flavours: [],
            sizes: [],
            hasCreationDates: false,
            hasRatings: false,
          },
        });
      })
      .catch((err) => {
        if (!active) return;
        setProducts([]);
        setError(err?.message || 'Unable to load products right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters, enabled, priceError, reloadNonce]);

  return {
    filters,
    setFilters,
    resetFilters,
    retry,
    products,
    meta,
    loading,
    error,
    priceError,
  };
}
