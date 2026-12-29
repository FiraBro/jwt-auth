import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.js';
import { loginRateLimit, refreshRateLimit, registerRateLimit } from '../middlewares/rateLimit.js';
import { loginSchema, registerSchema } from '../validations/auth.validation.js';

const router = Router();
router.post('/register', registerRateLimit, validate(registerSchema), authController.register);
router.post('/login', loginRateLimit, validate(loginSchema), authController.login);
router.post('/refresh', refreshRateLimit, authController.refresh);
router.post('/logout', authController.logout);
export default router;
