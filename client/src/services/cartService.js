import { apiRequest } from './apiClient';

export async function validateCartWithServer(cartItems = []) {
  const payloadItems = cartItems.map((item) => ({
    productId: item.productId || item.productSlug,
    productSlug: item.productSlug,
    variantId: item.variantId ? String(item.variantId) : undefined,
    sku: item.sku,
    quantity: Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1))),
    clientPriceInr: Number(item.priceInr || 0),
  }));

  const res = await apiRequest('/cart/validate', {
    method: 'POST',
    body: { items: payloadItems },
  });

  return res.data;
}

export async function validateWishlistWithServer(wishlistItems = []) {
  const payloadItems = wishlistItems.map((item) => ({
    productId: item._id || item.slug,
    slug: item.slug,
  }));

  const res = await apiRequest('/wishlist/validate', {
    method: 'POST',
    body: { items: payloadItems },
  });

  return res.data;
}

export async function saveAuthenticatedCart(cartItems = []) {
  const payloadItems = cartItems.map((item) => ({
    productId: item.productId || item.productSlug,
    productSlug: item.productSlug,
    variantId: item.variantId ? String(item.variantId) : undefined,
    sku: item.sku,
    quantity: Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1))),
    clientPriceInr: Number(item.priceInr || 0),
  }));

  const res = await apiRequest('/cart', {
    method: 'PUT',
    body: { items: payloadItems },
  });

  return res.data;
}

export async function saveAuthenticatedWishlist(wishlistItems = []) {
  const payloadItems = wishlistItems.map((item) => ({
    productId: item._id || item.slug,
    slug: item.slug,
  }));

  const res = await apiRequest('/wishlist', {
    method: 'PUT',
    body: { items: payloadItems },
  });

  return res.data;
}
