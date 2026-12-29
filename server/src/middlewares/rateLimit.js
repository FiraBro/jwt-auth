import rateLimit from 'express-rate-limit';

const options = {
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } },
};

export const registerRateLimit = rateLimit(options);
export const loginRateLimit = rateLimit(options);
export const refreshRateLimit = rateLimit(options);
