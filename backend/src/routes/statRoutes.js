import { Router } from 'express';
import {
  createStat,
  deleteStat,
  listStats,
  resetStats,
  updateStat,
} from '../controllers/statController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listStats);
router.post('/', requireAdmin, createStat);
router.post('/reset', requireAdmin, resetStats);
router.put('/:id', requireAdmin, updateStat);
router.delete('/:id', requireAdmin, deleteStat);

export default router;
