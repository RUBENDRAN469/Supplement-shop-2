import { Router } from 'express';
import healthRoutes from './health.routes.js';
import catalogRoutes from './catalog.routes.js';
import cartRoutes from './cart.routes.js';
import authRoutes from './auth.routes.js';
import accountRoutes from './account.routes.js';
import checkoutRoutes from './checkout.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/account', accountRoutes);
router.use('/', catalogRoutes);
router.use('/', cartRoutes);
router.use('/', checkoutRoutes);

export default router;
