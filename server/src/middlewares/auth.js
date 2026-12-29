import { tokenService } from '../services/token.service.js';
import { AppError } from '../utils/AppError.js';

export function requireAuth(req, _res, next) {
  const header = req.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
  try {
    req.auth = tokenService.verifyAccessToken(header.slice(7));
    next();
  } catch {
    next(new AppError('Invalid or expired access token', 401, 'INVALID_TOKEN'));
  }
}
