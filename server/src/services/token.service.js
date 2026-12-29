import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const tokenService = {
  signAccessToken(user) {
    return jwt.sign({ sub: user.id, role: user.role }, env.accessSecret, { expiresIn: env.accessExpiresIn });
  },
  verifyAccessToken(token) {
    return jwt.verify(token, env.accessSecret);
  },
  hash(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  },
};
