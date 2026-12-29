import { AppError } from '../utils/AppError.js';

export function notFound(_req, _res, next) {
  next(new AppError('Route not found', 404, 'NOT_FOUND'));
}

export function errorHandler(error, _req, res, _next) {
  const status = error instanceof AppError ? error.statusCode : 500;
  const code = error instanceof AppError ? error.code : 'INTERNAL_ERROR';
  if (status >= 500) console.error(error);
  res.status(status).json({ error: { code, message: status >= 500 ? 'Something went wrong' : error.message } });
}
