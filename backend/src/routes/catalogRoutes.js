import { Router } from 'express';
import { getCatalog, getHealth } from '../controllers/catalogController.js';

const router = Router();

router.get('/health', getHealth);
router.get('/catalog', getCatalog);

export default router;
