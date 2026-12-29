import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.js';
import { authRateLimit } from '../middlewares/rateLimit.js';
import { registerSchema } from '../validations/auth.validation.js';

const router = Router();
router.post('/register', authRateLimit, validate(registerSchema), authController.register);
export default router;
