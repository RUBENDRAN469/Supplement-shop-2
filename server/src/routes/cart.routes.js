import { Router } from 'express';
import {
  getAuthenticatedCart,
  getAuthenticatedWishlist,
  postSyncAuthenticatedCart,
  postSyncAuthenticatedWishlist,
  postValidateCart,
  postValidateWishlist,
  putAuthenticatedCart,
  putAuthenticatedWishlist,
} from '../controllers/cart.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { validateCartBodySchema, validateWishlistBodySchema } from '../validators/cart.validator.js';

const router = Router();

// Guest + Public live validation routes
router.post('/cart/validate', validateRequest({ body: validateCartBodySchema }), postValidateCart);
router.post(
  '/wishlist/validate',
  validateRequest({ body: validateWishlistBodySchema }),
  postValidateWishlist
);

// Authenticated customer cart & wishlist persistence + merge routes
router.get('/cart', requireAuth, getAuthenticatedCart);
router.put(
  '/cart',
  requireAuth,
  verifyCsrf,
  validateRequest({ body: validateCartBodySchema }),
  putAuthenticatedCart
);
router.post(
  '/cart/sync',
  requireAuth,
  verifyCsrf,
  validateRequest({ body: validateCartBodySchema }),
  postSyncAuthenticatedCart
);

router.get('/wishlist', requireAuth, getAuthenticatedWishlist);
router.put(
  '/wishlist',
  requireAuth,
  verifyCsrf,
  validateRequest({ body: validateWishlistBodySchema }),
  putAuthenticatedWishlist
);
router.post(
  '/wishlist/sync',
  requireAuth,
  verifyCsrf,
  validateRequest({ body: validateWishlistBodySchema }),
  postSyncAuthenticatedWishlist
);

export default router;
