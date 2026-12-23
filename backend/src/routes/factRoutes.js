import { Router } from 'express';
import {
  createFact,
  deleteFact,
  listFacts,
  resetFacts,
  updateFact,
} from '../controllers/factController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listFacts);
router.post('/', requireAdmin, createFact);
router.post('/reset', requireAdmin, resetFacts);
router.put('/:id', requireAdmin, updateFact);
router.delete('/:id', requireAdmin, deleteFact);

export default router;
