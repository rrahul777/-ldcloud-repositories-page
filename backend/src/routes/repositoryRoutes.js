import { Router } from 'express';
import {
  createRepository,
  deleteRepository,
  listRepositories,
  resetRepositories,
  updateRepository,
} from '../controllers/repositoryController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listRepositories);
router.post('/', requireAdmin, createRepository);
router.post('/reset', requireAdmin, resetRepositories);
router.put('/:id', requireAdmin, updateRepository);
router.delete('/:id', requireAdmin, deleteRepository);

export default router;
