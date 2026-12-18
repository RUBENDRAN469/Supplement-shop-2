import { apiRequest } from './apiClient';

export async function fetchCategories() {
  const res = await apiRequest('/categories');
  return res.data;
}

export async function fetchCategoryBySlug(slug) {
  const res = await apiRequest(`/categories/${encodeURIComponent(slug)}`);
  return res.data;
}

export async function fetchBrands() {
  const res = await apiRequest('/brands');
  return res.data;
}

export async function fetchBrandBySlug(slug) {
  const res = await apiRequest(`/brands/${encodeURIComponent(slug)}`);
  return res.data;
}

export async function fetchProducts(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const queryString = searchParams.toString();
  const endpoint = queryString ? `/products?${queryString}` : '/products';
  const res = await apiRequest(endpoint);
  return {
    items: res.data || [],
    meta: res.meta || { page: 1, limit: 24, total: 0, totalPages: 1 },
  };
}

export async function fetchProductBySlug(slug) {
  const res = await apiRequest(`/products/${encodeURIComponent(slug)}`);
  return res.data;
}

export async function fetchRelatedProducts(slug, limit = 4) {
  const res = await apiRequest(
    `/products/${encodeURIComponent(slug)}/related?limit=${encodeURIComponent(limit)}`
  );
  return res.data || [];
}

export async function fetchSearchSuggestions(query, limit = 6) {
  const res = await apiRequest(
    `/products/suggestions?q=${encodeURIComponent(query)}&limit=${encodeURIComponent(limit)}`
  );
  return res.data || { products: [], brands: [], categories: [], flavours: [], productTypes: [] };
}

export async function validateProductSelection(slug, { sku, quantity, existingQuantity = 0 }) {
  const res = await apiRequest(`/products/${encodeURIComponent(slug)}/validate-selection`, {
    method: 'POST',
    body: { sku, quantity, existingQuantity },
  });
  return res.data;
}
