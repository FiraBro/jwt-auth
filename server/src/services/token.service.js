import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const algorithm = 'HS256';

export const tokenService = {
  signAccessToken(user) {
    return jwt.sign({ sub: user.id, role: user.role }, env.accessSecret, {
      algorithm,
      expiresIn: env.accessExpiresIn,
    });
  },
  verifyAccessToken(token) {
    return jwt.verify(token, env.accessSecret, { algorithms: [algorithm] });
  },
  signRefreshToken(userId, familyId, tokenId) {
    return jwt.sign({ sub: userId, familyId }, env.refreshSecret, {
      algorithm,
      expiresIn: env.refreshExpiresIn,
      jwtid: tokenId,
    });
  },
  verifyRefreshToken(token) {
    return jwt.verify(token, env.refreshSecret, { algorithms: [algorithm] });
  },
  hash(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
  },
};
