import { Router } from 'express';
import { getCurrentUser, listUsers } from '../controllers/user.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/role.js';

const router = Router();
router.get('/me', requireAuth, getCurrentUser);
router.get('/', requireAuth, requireRole('admin'), listUsers);
export default router;
