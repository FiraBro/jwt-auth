import { RefreshTokenFamily } from '../models/refreshTokenFamily.model.js';

export const refreshTokenFamilyRepository = {
  create: (data) => RefreshTokenFamily.create(data),
  findById: (familyId) => RefreshTokenFamily.findById(familyId),
  findActive: (familyId) => RefreshTokenFamily.findOne({ _id: familyId, revokedAt: null }),
  acquire: (familyId, lockId, now, lockExpiresAt) => RefreshTokenFamily.findOneAndUpdate(
    {
      _id: familyId,
      revokedAt: null,
      $or: [{ lockExpiresAt: null }, { lockExpiresAt: { $lte: now } }],
    },
    { $set: { lockId, lockExpiresAt } },
    { returnDocument: 'after' },
  ),
  release: (familyId, lockId) => RefreshTokenFamily.updateOne(
    { _id: familyId, lockId },
    { $unset: { lockId: '', lockExpiresAt: '' } },
  ),
  revoke: (familyId) => RefreshTokenFamily.findByIdAndUpdate(
    familyId,
    { $set: { revokedAt: new Date() }, $unset: { lockId: '', lockExpiresAt: '' } },
    { returnDocument: 'after' },
  ),
};
