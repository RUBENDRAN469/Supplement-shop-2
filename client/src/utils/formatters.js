export function formatInr(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function getDiscountPercent(mrpInr, priceInr) {
  if (!mrpInr || !priceInr || mrpInr <= priceInr) {
    return 0;
  }
  return Math.round(((mrpInr - priceInr) / mrpInr) * 100);
}

export function getPrimaryProductImage(product, activeVariant = null) {
  if (activeVariant?.images?.length && activeVariant.images[0]?.url) {
    return activeVariant.images[0];
  }
  if (product?.images?.length) {
    const primary = product.images.find((img) => img?.isPrimary && img?.url);
    if (primary) return primary;
    if (product.images[0]?.url) return product.images[0];
  }
  return {
    url: '',
    alt: product?.name || 'Product image unavailable',
    isPlaceholder: true,
  };
}
