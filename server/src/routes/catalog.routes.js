import { Router } from 'express';
import {
  getBrand,
  getBrands,
  getCategories,
  getCategory,
  getProduct,
  getProducts,
  getPublicStoreConfig,
  getRelated,
  getSuggestions,
  postProductStockAlert,
  postValidateSelection,
} from '../controllers/catalog.controller.js';
import { publicStockAlertSchema } from '../admin/validators/admin.validator.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  productIdentifierParamSchema,
  productListQuerySchema,
  productSuggestionsQuerySchema,
  relatedProductsQuerySchema,
  slugParamSchema,
  validateSelectionBodySchema,
} from '../validators/catalog.validator.js';

const router = Router();

router.get('/categories', getCategories);
router.get('/categories/:slug', validateRequest({ params: slugParamSchema }), getCategory);

router.get('/brands', getBrands);
router.get('/brands/:slug', validateRequest({ params: slugParamSchema }), getBrand);

router.get('/products', validateRequest({ query: productListQuerySchema }), getProducts);
router.get(
  '/products/suggestions',
  validateRequest({ query: productSuggestionsQuerySchema }),
  getSuggestions
);
router.get(
  '/products/:slug',
  validateRequest({ params: productIdentifierParamSchema }),
  getProduct
);
router.get(
  '/products/:slug/related',
  validateRequest({ params: productIdentifierParamSchema, query: relatedProductsQuerySchema }),
  getRelated
);
router.post(
  '/products/:slug/validate-selection',
  validateRequest({ params: productIdentifierParamSchema, body: validateSelectionBodySchema }),
  postValidateSelection
);
router.post(
  '/products/:slug/stock-alerts',
  validateRequest({ params: productIdentifierParamSchema, body: publicStockAlertSchema }),
  postProductStockAlert
);
router.get('/store-config', getPublicStoreConfig);

export default router;
