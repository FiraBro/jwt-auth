import { RefreshToken } from '../models/refreshToken.model.js';

export const refreshTokenRepository = {
  create: (data) => RefreshToken.create(data),
  findActiveByHash: (tokenHash) => RefreshToken.findOne({ tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } }),
  revoke: (id) => RefreshToken.findByIdAndUpdate(id, { revokedAt: new Date() }),
};
