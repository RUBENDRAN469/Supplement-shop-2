import { Router } from 'express';
import {
  getAddresses,
  getProfile,
  patchAddress,
  patchProfile,
  postAddress,
  putPassword,
  removeAddress,
} from '../controllers/account.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { verifyCsrf } from '../middleware/csrf.middleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  addressBodySchema,
  addressIdParamSchema,
  changePasswordBodySchema,
  updateProfileBodySchema,
} from '../validators/auth.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/profile', getProfile);
router.patch(
  '/profile',
  verifyCsrf,
  validateRequest({ body: updateProfileBodySchema }),
  patchProfile
);
router.put(
  '/password',
  verifyCsrf,
  validateRequest({ body: changePasswordBodySchema }),
  putPassword
);

router.get('/addresses', getAddresses);
router.post(
  '/addresses',
  verifyCsrf,
  validateRequest({ body: addressBodySchema }),
  postAddress
);
router.patch(
  '/addresses/:addressId',
  verifyCsrf,
  validateRequest({ params: addressIdParamSchema, body: addressBodySchema }),
  patchAddress
);
router.delete(
  '/addresses/:addressId',
  verifyCsrf,
  validateRequest({ params: addressIdParamSchema }),
  removeAddress
);

export default router;
