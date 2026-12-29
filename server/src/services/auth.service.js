import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { AppError } from '../utils/AppError.js';
import { userRepository } from '../repositories/user.repository.js';
import { refreshTokenRepository } from '../repositories/refreshToken.repository.js';
import { refreshTokenFamilyRepository } from '../repositories/refreshTokenFamily.repository.js';
import { tokenService } from './token.service.js';

const dummyPasswordHash = bcrypt.hash(crypto.randomUUID(), 12);
const invalidRefreshToken = () => new AppError('Invalid refresh token', 401, 'INVALID_TOKEN');

async function createRefreshToken(user, familyId) {
  const refreshToken = tokenService.signRefreshToken(user.id, familyId, crypto.randomUUID());
  await refreshTokenRepository.create({
    user: user.id,
    familyId,
    tokenHash: tokenService.hash(refreshToken),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  return refreshToken;
}

async function createRefreshFamily(user) {
  const familyId = crypto.randomUUID();
  await refreshTokenFamilyRepository.create({ _id: familyId, user: user.id });
  return createRefreshToken(user, familyId);
}

function readRefreshClaims(rawToken) {
  try {
    const claims = tokenService.verifyRefreshToken(rawToken);
    if (typeof claims.sub !== 'string' || typeof claims.familyId !== 'string' || typeof claims.jti !== 'string') {
      throw invalidRefreshToken();
    }
    return claims;
  } catch {
    throw invalidRefreshToken();
  }
}

function sameUser(tokenUserId, claimUserId) {
  return String(tokenUserId) === claimUserId;
}

async function withFamilyLock(familyId, operation, { waitMs = 10_000, returnIfRevoked = false } = {}) {
  const lockId = crypto.randomUUID();
  const deadline = waitMs === null ? Number.POSITIVE_INFINITY : Date.now() + waitMs;
  let acquired = false;
  while (!acquired) {
    const now = new Date();
    const family = await refreshTokenFamilyRepository.acquire(
      familyId,
      lockId,
      now,
      new Date(now.getTime() + 60_000),
    );
    if (family) {
      acquired = true;
      break;
    }

    const currentFamily = await refreshTokenFamilyRepository.findById(familyId);
    if (!currentFamily) throw invalidRefreshToken();
    if (currentFamily.revokedAt) {
      if (returnIfRevoked) return;
      throw invalidRefreshToken();
    }
    if (Date.now() >= deadline) {
      throw new AppError('Authentication operation is busy', 503, 'AUTH_OPERATION_BUSY');
    }
    await new Promise((resolve) => setTimeout(resolve, 15));
  }

  try {
    return await operation();
  } finally {
    await refreshTokenFamilyRepository.release(familyId, lockId);
  }
}

export const authService = {
  async register({ name, email, password }) {
    if (await userRepository.findByEmail(email)) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_IN_USE');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    let user;
    try {
      user = await userRepository.create({ name, email, password: passwordHash });
    } catch (error) {
      if (error?.code === 11000) throw new AppError('An account with this email already exists', 409, 'EMAIL_IN_USE');
      throw error;
    }
    const accessToken = tokenService.signAccessToken(user);
    const refreshToken = await createRefreshFamily(user);
    return {
      accessToken,
      refreshToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  },
  async login({ email, password }) {
    const user = await userRepository.findByEmail(email);
    const passwordHash = user ? user.password : await dummyPasswordHash;
    const passwordMatches = await bcrypt.compare(password, passwordHash);
    if (!user || !passwordMatches) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const accessToken = tokenService.signAccessToken(user);
    const refreshToken = await createRefreshFamily(user);
    return {
      accessToken,
      refreshToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  },
  async refresh(rawToken) {
    if (!rawToken || typeof rawToken !== 'string') throw invalidRefreshToken();
    const claims = readRefreshClaims(rawToken);
    const tokenHash = tokenService.hash(rawToken);

    return withFamilyLock(claims.familyId, async () => {
      const storedToken = await refreshTokenRepository.findByHash(tokenHash);
      if (!storedToken
        || storedToken.familyId !== claims.familyId
        || !sameUser(storedToken.user, claims.sub)) {
        throw invalidRefreshToken();
      }

      const family = await refreshTokenFamilyRepository.findActive(claims.familyId);
      if (!family || !sameUser(family.user, claims.sub)) throw invalidRefreshToken();

      if (storedToken.usedAt || storedToken.revokedAt) {
        await refreshTokenFamilyRepository.revoke(claims.familyId);
        await refreshTokenRepository.revokeFamily(claims.familyId);
        throw invalidRefreshToken();
      }
      if (storedToken.expiresAt <= new Date()) throw invalidRefreshToken();

      const consumedToken = await refreshTokenRepository.consume(storedToken.id);
      if (!consumedToken) {
        const currentToken = await refreshTokenRepository.findByHash(tokenHash);
        if (currentToken?.usedAt || currentToken?.revokedAt) {
          await refreshTokenFamilyRepository.revoke(claims.familyId);
          await refreshTokenRepository.revokeFamily(claims.familyId);
        }
        throw invalidRefreshToken();
      }

      const user = await userRepository.findPublicById(claims.sub);
      if (!user) {
        await refreshTokenFamilyRepository.revoke(claims.familyId);
        await refreshTokenRepository.revokeFamily(claims.familyId);
        throw invalidRefreshToken();
      }

      const refreshToken = await createRefreshToken(user, claims.familyId);
      const familyAfterInsert = await refreshTokenFamilyRepository.findActive(claims.familyId);
      if (!familyAfterInsert) {
        await refreshTokenRepository.revokeFamily(claims.familyId);
        throw invalidRefreshToken();
      }
      return { accessToken: tokenService.signAccessToken(user), refreshToken };
    });
  },
  async logout(rawToken) {
    if (rawToken === undefined) return;
    if (typeof rawToken !== 'string' || rawToken.length === 0) throw invalidRefreshToken();
    const claims = readRefreshClaims(rawToken);
    const tokenHash = tokenService.hash(rawToken);
    const storedToken = await refreshTokenRepository.findByHash(tokenHash);
    if (!storedToken
      || storedToken.familyId !== claims.familyId
      || !sameUser(storedToken.user, claims.sub)) {
      throw invalidRefreshToken();
    }
    const family = await refreshTokenFamilyRepository.findById(claims.familyId);
    if (!family || !sameUser(family.user, claims.sub)) throw invalidRefreshToken();

    return withFamilyLock(claims.familyId, async () => {
      const currentToken = await refreshTokenRepository.findByHash(tokenHash);
      if (!currentToken
        || currentToken.familyId !== claims.familyId
        || !sameUser(currentToken.user, claims.sub)) {
        throw invalidRefreshToken();
      }
      const currentFamily = await refreshTokenFamilyRepository.findById(claims.familyId);
      if (!currentFamily || !sameUser(currentFamily.user, claims.sub)) throw invalidRefreshToken();

      await refreshTokenFamilyRepository.revoke(claims.familyId);
      await refreshTokenRepository.revokeFamily(claims.familyId);
    }, { waitMs: null, returnIfRevoked: true });
  },
};
