export const PRODUCT_GRID_CLASSES =
  'grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 md:gap-6 lg:gap-7 xl:gap-8';

export const PRODUCT_SIDEBAR_GRID_CLASSES =
  'grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-4 sm:gap-5 md:gap-6 lg:gap-7 xl:gap-8';

export function getCatalogSortOptions(facets = {}) {
  const options = [
    { value: 'featured', label: 'Sort: Featured' },
    { value: 'price_asc', label: 'Price: Low to High' },
    { value: 'price_desc', label: 'Price: High to Low' },
    { value: 'discount_desc', label: 'Highest Discount' },
    { value: 'name_asc', label: 'Name: A to Z' },
  ];
  if (facets.hasCreationDates) {
    options.splice(1, 0, { value: 'newest', label: 'Sort: Newest First' });
  }
  if (facets.hasRatings) {
    options.push({ value: 'best_rated', label: 'Best Rated' });
  }
  return options;
}

export function buildActiveFilterPills(
  filters,
  { categories = [], brands = [], showCategory = true, showBrand = true } = {}
) {
  const pills = [];
  if (filters.search) pills.push({ key: 'search', label: `Search: "${filters.search}"` });
  if (filters.category && showCategory) {
    const catName = categories.find((c) => c.slug === filters.category)?.name || filters.category;
    pills.push({ key: 'category', label: `Category: ${catName}` });
  }
  if (filters.brand && showBrand) {
    const brandName = brands.find((b) => b.slug === filters.brand)?.name || filters.brand;
    pills.push({ key: 'brand', label: `Brand: ${brandName}` });
  }
  if (filters.flavour) pills.push({ key: 'flavour', label: `Flavour: ${filters.flavour}` });
  if (filters.size) pills.push({ key: 'size', label: `Size: ${filters.size}` });
  if (filters.minPrice !== '') pills.push({ key: 'minPrice', label: `Min: ₹${filters.minPrice}` });
  if (filters.maxPrice !== '') pills.push({ key: 'maxPrice', label: `Max: ₹${filters.maxPrice}` });
  if (filters.inStock === 'true') pills.push({ key: 'inStock', label: 'In Stock Only' });
  if (filters.discounted === 'true')
    pills.push({ key: 'discounted', label: 'Special Offers' });
  return pills;
}
