import { RefreshToken } from '../models/refreshToken.model.js';

export const refreshTokenRepository = {
  create: (data) => RefreshToken.create(data),
  findByHash: (tokenHash) => RefreshToken.findOne({ tokenHash }),
  consume: (id) => RefreshToken.findOneAndUpdate(
    { _id: id, usedAt: null, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } },
    { returnDocument: 'after' },
  ),
  revokeFamily: (familyId) => RefreshToken.updateMany(
    { familyId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  ),
};
