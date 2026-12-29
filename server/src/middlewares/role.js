import { AppError } from '../utils/AppError.js';

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.auth || !roles.includes(req.auth.role)) return next(new AppError('Insufficient permissions', 403, 'FORBIDDEN'));
  next();
};
