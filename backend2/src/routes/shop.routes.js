import { Router } from 'express';
import { protect, authorizeRoles } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createShop, getShops, getShopDetails, assignShopManager } from '../controllers/shop.controller.js';
import { createShopSchema } from '../schemas/shop.schema.js';

const router = Router();

router.get('/', protect, authorizeRoles('admin'), getShops);
router.post('/', protect, authorizeRoles('admin'), validate(createShopSchema), createShop);
router.get('/:shopId', protect, authorizeRoles('admin'), getShopDetails);
router.put('/:shopId/manager', protect, authorizeRoles('admin'), assignShopManager);

export default router;
