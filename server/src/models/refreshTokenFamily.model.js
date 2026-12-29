import mongoose from 'mongoose';

const refreshTokenFamilySchema = new mongoose.Schema({
  _id: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  revokedAt: { type: Date, default: null },
  lockId: { type: String, default: null },
  lockExpiresAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

export const RefreshTokenFamily = mongoose.model('RefreshTokenFamily', refreshTokenFamilySchema);
