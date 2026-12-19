import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getBrandBySlug,
  getCategoryBySlug,
  getProductBySlug,
  getRelatedProducts,
  getSearchSuggestions,
  listBrands,
  listCategories,
  listProducts,
  validateProductSelection,
} from '../services/catalog.service.js';
import { createPublicStockAlert, getStoreSettingsData } from '../admin/services/adminOperations.service.js';

export const getCategories = asyncHandler(async (_req, res) => {
  const categories = await listCategories();
  res.status(200).json(new ApiResponse(200, 'Categories fetched successfully', categories));
});

export const getCategory = asyncHandler(async (req, res) => {
  const category = await getCategoryBySlug(req.params.slug);
  res.status(200).json(new ApiResponse(200, 'Category fetched successfully', category));
});

export const getBrands = asyncHandler(async (_req, res) => {
  const brands = await listBrands();
  res.status(200).json(new ApiResponse(200, 'Brands fetched successfully', brands));
});

export const getBrand = asyncHandler(async (req, res) => {
  const brand = await getBrandBySlug(req.params.slug);
  res.status(200).json(new ApiResponse(200, 'Brand fetched successfully', brand));
});

export const getProducts = asyncHandler(async (req, res) => {
  const result = await listProducts(req.query);
  res
    .status(200)
    .json(new ApiResponse(200, 'Products fetched successfully', result.items, result.pagination));
});

export const getSuggestions = asyncHandler(async (req, res) => {
  const suggestions = await getSearchSuggestions(req.query.q, req.query.limit);
  res.status(200).json(new ApiResponse(200, 'Search suggestions fetched', suggestions));
});

export const getProduct = asyncHandler(async (req, res) => {
  const product = await getProductBySlug(req.params.slug);
  res.status(200).json(new ApiResponse(200, 'Product fetched successfully', product));
});

export const getRelated = asyncHandler(async (req, res) => {
  const products = await getRelatedProducts(req.params.slug, req.query.limit);
  res.status(200).json(new ApiResponse(200, 'Related products fetched successfully', products));
});

export const postValidateSelection = asyncHandler(async (req, res) => {
  const verification = await validateProductSelection(req.params.slug, req.body);
  res.status(200).json(new ApiResponse(200, 'Variant and stock verified', verification));
});

export const getPublicStoreConfig = asyncHandler(async (_req, res) => {
  const settings = await getStoreSettingsData();
  res.status(200).json(new ApiResponse(200, 'Store configuration fetched', settings));
});

export const postProductStockAlert = asyncHandler(async (req, res) => {
  const entry = await createPublicStockAlert(req.params.slug, req.body);
  res
    .status(201)
    .json(new ApiResponse(201, 'You will be notified when this item is back in stock', entry));
});
