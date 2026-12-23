import { Router } from 'express';
import {
  createRoute,
  deleteRoute,
  listRoutes,
  resetRoutes,
  updateRoute,
} from '../controllers/routeController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listRoutes);
router.post('/', requireAdmin, createRoute);
router.post('/reset', requireAdmin, resetRoutes);
router.put('/:id', requireAdmin, updateRoute);
router.delete('/:id', requireAdmin, deleteRoute);

export default router;
