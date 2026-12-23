import express, { Router } from 'express';
import {
  login,
  logout,
  me,
  tabClose,
  tabOpen,
} from '../controllers/authController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

function normalizeBeaconBody(req, res, next) {
  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    if (!trimmed) {
      req.body = {};
    } else {
      try {
        const parsed = JSON.parse(trimmed);
        req.body = parsed && typeof parsed === 'object' ? parsed : {};
      } catch {
        res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
        return;
      }
    }
  }
  next();
}

const parseBeaconJson = [
  express.text({ type: 'text/plain', limit: '64kb' }),
  normalizeBeaconBody,
];

router.post('/login', login);
router.get('/me', me);
router.post('/logout', logout);
router.post('/tab-open', ...parseBeaconJson, requireAdmin, tabOpen);
router.post('/tab-close', ...parseBeaconJson, requireAdmin, tabClose);

export default router;
