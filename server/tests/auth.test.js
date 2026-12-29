import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { RefreshToken } from '../src/models/refreshToken.model.js';
import { RefreshTokenFamily } from '../src/models/refreshTokenFamily.model.js';
import { env } from '../src/config/env.js';
import { tokenService } from '../src/services/token.service.js';
import { refreshTokenFamilyRepository } from '../src/repositories/refreshTokenFamily.repository.js';

const refreshCookie = (header) => header.match(/(?:^|,\s*)refreshToken=([^;]+)/)?.[1];
const withRefreshCookie = (requestBuilder, token) => requestBuilder.set('Cookie', `refreshToken=${token}`);

describe('POST /api/auth/register', () => {
  it('creates a user, returns an access token, and sets a hashed refresh cookie', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada Lovelace', email: 'ADA@example.com', password: 'correct-horse-42' })
      .expect(201);

    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(response.body.data.user).toMatchObject({
      name: 'Ada Lovelace', email: 'ada@example.com', role: 'user',
    });
    expect(response.body.data).not.toHaveProperty('refreshToken');
    const cookie = response.headers['set-cookie']?.[0];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api/auth');
    const rawRefreshToken = refreshCookie(cookie);
    expect(rawRefreshToken).toEqual(expect.any(String));

    const savedUser = await User.findOne({ email: 'ada@example.com' }).select('+password');
    expect(savedUser.password).not.toBe('correct-horse-42');
    expect(response.body.data.user.role).toBe('user');
    const savedToken = await RefreshToken.findOne({ user: savedUser.id });
    expect(savedToken.tokenHash).toBe(tokenService.hash(rawRefreshToken));
    expect(savedToken.tokenHash).toMatch(/^[a-f\d]{64}$/);
    expect(savedToken.toObject()).not.toHaveProperty('token');
    expect(savedToken.tokenHash).not.toBe(rawRefreshToken);
    expect(savedToken.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * 24 * 60 * 60 * 1000);
  });

  it('rejects duplicate email addresses without creating another user', async () => {
    const details = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse-42' };
    await request(app).post('/api/auth/register').send(details).expect(201);
    const response = await request(app).post('/api/auth/register').send(details).expect(409);

    expect(response.body.error.code).toBe('EMAIL_IN_USE');
    expect(await User.countDocuments({ email: details.email })).toBe(1);
  });

  it('does not allow a client to choose a role', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse-42', role: 'admin',
    }).expect(400);

    expect(await User.countDocuments()).toBe(0);
  });
});

describe('POST /api/auth/login', () => {
  const account = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse-42' };

  it('logs in with a new refresh token family', async () => {
    await request(app).post('/api/auth/register').send(account).expect(201);
    const firstToken = await RefreshToken.findOne({ user: (await User.findOne({ email: account.email })).id });

    const response = await request(app).post('/api/auth/login').send({
      email: 'ADA@example.com', password: account.password,
    }).expect(200);

    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(response.body.data.user).toMatchObject({ email: account.email, role: 'user' });
    expect(response.body.data).not.toHaveProperty('refreshToken');
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    const loginToken = await RefreshToken.findOne({
      user: firstToken.user,
      tokenHash: tokenService.hash(refreshCookie(response.headers['set-cookie'][0])),
    });
    expect(loginToken).toBeTruthy();
    expect(loginToken.familyId).not.toBe(firstToken.familyId);
  });

  it('returns the same 401 message for an unknown email and a wrong password', async () => {
    const compareSpy = vi.spyOn(bcrypt, 'compare');
    let unknownEmail;
    let wrongPassword;
    try {
      unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'missing@example.com', password: account.password,
      }).expect(401);
      expect(compareSpy).toHaveBeenCalledWith(account.password, expect.stringMatching(/^\$2[aby]\$12\$/));
      await request(app).post('/api/auth/register').send(account).expect(201);
      wrongPassword = await request(app).post('/api/auth/login').send({
        email: account.email, password: 'incorrect-password',
      }).expect(401);
    } finally {
      compareSpy.mockRestore();
    }

    expect(unknownEmail.body.error.message).toBe('Invalid email or password');
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
    expect(wrongPassword.body.error.code).toBe(unknownEmail.body.error.code);
  });

  it('rejects invalid input', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'not-an-email', password: '',
    }).expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rate limits repeated login attempts', async () => {
    let status;
    for (let attempt = 0; attempt < 25 && status !== 429; attempt += 1) {
      status = (await request(app).post('/api/auth/login').send({})).status;
    }
    expect(status).toBe(429);
  });
});

describe('POST /api/auth/refresh', () => {
  const account = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse-42' };

  it('rotates the token and keeps the same family', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    const oldToken = refreshCookie(registration.headers['set-cookie'][0]);
    const oldHash = tokenService.hash(oldToken);
    const oldRecord = await RefreshToken.findOne({ tokenHash: oldHash });

    const response = await withRefreshCookie(request(app).post('/api/auth/refresh'), oldToken).expect(200);
    const newToken = refreshCookie(response.headers['set-cookie'][0]);
    const oldRecordAfterRefresh = await RefreshToken.findOne({ tokenHash: oldHash });
    const newRecord = await RefreshToken.findOne({ tokenHash: tokenService.hash(newToken) });

    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(newToken).toEqual(expect.any(String));
    expect(oldRecordAfterRefresh.usedAt).toBeInstanceOf(Date);
    expect(newRecord.familyId).toBe(oldRecord.familyId);
    expect(newRecord.revokedAt).toBeNull();
  });

  it('returns 401 for an expired refresh JWT', async () => {
    const expiredToken = jwt.sign({
      sub: '507f1f77bcf86cd799439011', familyId: 'expired-family',
    }, env.refreshSecret, { algorithm: 'HS256', expiresIn: -1, jwtid: 'expired-token' });

    await withRefreshCookie(request(app).post('/api/auth/refresh'), expiredToken).expect(401);
  });

  it('returns 401 when the refresh cookie is missing', async () => {
    await request(app).post('/api/auth/refresh').expect(401);
  });

  it('returns 401 for a tampered refresh JWT', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    const token = refreshCookie(registration.headers['set-cookie'][0]);
    await withRefreshCookie(request(app).post('/api/auth/refresh'), `${token}x`).expect(401);
  });

  it('revokes the whole family when a used token is presented again', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    const oldToken = refreshCookie(registration.headers['set-cookie'][0]);
    const initial = await withRefreshCookie(request(app).post('/api/auth/refresh'), oldToken).expect(200);
    const replacement = refreshCookie(initial.headers['set-cookie'][0]);
    const oldRecord = await RefreshToken.findOne({ tokenHash: tokenService.hash(oldToken) });

    await withRefreshCookie(request(app).post('/api/auth/refresh'), oldToken).expect(401);

    const family = await RefreshTokenFamily.findById(oldRecord.familyId);
    const familyTokens = await RefreshToken.find({ familyId: oldRecord.familyId });
    expect(family.revokedAt).toBeInstanceOf(Date);
    expect(familyTokens).toHaveLength(2);
    expect(familyTokens.every((token) => token.revokedAt instanceof Date)).toBe(true);
    expect(refreshCookie(initial.headers['set-cookie'][0])).toBe(replacement);
  });

  it('revokes a logged-out token family', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    const token = refreshCookie(registration.headers['set-cookie'][0]);
    const record = await RefreshToken.findOne({ tokenHash: tokenService.hash(token) });

    const logoutResponse = await withRefreshCookie(request(app).post('/api/auth/logout'), token).expect(204);
    expect(logoutResponse.headers['set-cookie'][0]).toContain('Path=/api/auth');
    expect(logoutResponse.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(logoutResponse.headers['set-cookie'][0]).toContain('SameSite=Strict');
    await withRefreshCookie(request(app).post('/api/auth/refresh'), token).expect(401);
    expect((await RefreshTokenFamily.findById(record.familyId)).revokedAt).toBeInstanceOf(Date);
  });

  it('allows logout when the refresh cookie is missing', async () => {
    const response = await request(app).post('/api/auth/logout').expect(204);
    expect(response.headers['set-cookie'][0]).toContain('Path=/api/auth');
  });

  it('returns 401 and clears the cookie when logout receives an invalid token', async () => {
    const response = await withRefreshCookie(
      request(app).post('/api/auth/logout'),
      'not-a-valid-refresh-token',
    ).expect(401);
    expect(response.headers['set-cookie'][0]).toContain('Path=/api/auth');
  });

  it('serializes simultaneous refreshes and revokes a replacement after reuse', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    const oldToken = refreshCookie(registration.headers['set-cookie'][0]);
    const results = await Promise.all([
      withRefreshCookie(request(app).post('/api/auth/refresh'), oldToken),
      withRefreshCookie(request(app).post('/api/auth/refresh'), oldToken),
    ]);
    const statuses = results.map((result) => result.status).sort();
    const oldRecord = await RefreshToken.findOne({ tokenHash: tokenService.hash(oldToken) });

    expect(statuses).toEqual([200, 401]);
    expect((await RefreshTokenFamily.findById(oldRecord.familyId)).revokedAt).toBeInstanceOf(Date);
    const familyTokens = await RefreshToken.find({ familyId: oldRecord.familyId });
    expect(familyTokens).toHaveLength(2);
    expect(familyTokens.every((token) => token.revokedAt instanceof Date)).toBe(true);
  });

  it('waits for a locked family during logout instead of returning busy', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    const token = refreshCookie(registration.headers['set-cookie'][0]);
    const record = await RefreshToken.findOne({ tokenHash: tokenService.hash(token) });
    const ownerId = 'test-lock-owner';
    await RefreshTokenFamily.updateOne({ _id: record.familyId }, {
      $set: { lockId: ownerId, lockExpiresAt: new Date(Date.now() + 5_000) },
    });

    let completed = false;
    const logoutPromise = withRefreshCookie(request(app).post('/api/auth/logout'), token)
      .then((response) => { completed = true; return response; });
    await new Promise((resolve) => setTimeout(resolve, 75));
    expect(completed).toBe(false);
    await refreshTokenFamilyRepository.release(record.familyId, ownerId);

    await logoutPromise.then((response) => expect(response.status).toBe(204));
    expect((await RefreshTokenFamily.findById(record.familyId)).revokedAt).toBeInstanceOf(Date);
  });

  it('does not let an expired lock owner release or overwrite its successor', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    const token = refreshCookie(registration.headers['set-cookie'][0]);
    const record = await RefreshToken.findOne({ tokenHash: tokenService.hash(token) });
    const oldOwner = 'expired-owner';
    const currentOwner = 'current-owner';
    const now = new Date();
    await RefreshTokenFamily.updateOne({ _id: record.familyId }, {
      $set: { lockId: oldOwner, lockExpiresAt: new Date(now.getTime() - 1) },
    });

    const acquired = await refreshTokenFamilyRepository.acquire(
      record.familyId, currentOwner, now, new Date(now.getTime() + 60_000),
    );
    expect(acquired.lockId).toBe(currentOwner);
    const overwrite = await refreshTokenFamilyRepository.acquire(
      record.familyId, 'other-owner', now, new Date(now.getTime() + 60_000),
    );
    expect(overwrite).toBeNull();

    await refreshTokenFamilyRepository.release(record.familyId, oldOwner);
    expect((await RefreshTokenFamily.findById(record.familyId)).lockId).toBe(currentOwner);
    await refreshTokenFamilyRepository.release(record.familyId, currentOwner);
  });
});

describe('protected user routes', () => {
  const account = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct-horse-42' };

  it('rejects a request without an access token', async () => {
    await request(app).get('/api/users/me').expect(401);
  });

  it('rejects an invalid access token', async () => {
    await request(app).get('/api/users/me').set('Authorization', 'Bearer invalid.token.value').expect(401);
  });

  it('rejects an expired access token', async () => {
    const expiredToken = jwt.sign({ sub: '507f1f77bcf86cd799439011', role: 'user' }, env.accessSecret, {
      algorithm: 'HS256', expiresIn: -1,
    });
    await request(app).get('/api/users/me').set('Authorization', `Bearer ${expiredToken}`).expect(401);
  });

  it('does not accept a refresh token as an access token', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    const refreshToken = refreshCookie(registration.headers['set-cookie'][0]);
    await request(app).get('/api/users/me').set('Authorization', `Bearer ${refreshToken}`).expect(401);
  });

  it('denies a normal user access to the admin users route', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    await request(app).get('/api/users').set(
      'Authorization', `Bearer ${registration.body.data.accessToken}`,
    ).expect(403);
  });

  it('allows an admin to read users without returning password hashes', async () => {
    const registration = await request(app).post('/api/auth/register').send(account).expect(201);
    const userId = registration.body.data.user.id;
    await User.findByIdAndUpdate(userId, { $set: { role: 'admin' } });
    const adminToken = tokenService.signAccessToken({ id: userId, role: 'admin' });

    const response = await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(response.body.data.users).toHaveLength(1);
    expect(response.body.data.users[0]).toMatchObject({ id: userId, role: 'admin' });
    expect(response.body.data.users[0]).not.toHaveProperty('password');
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');

    const profile = await request(app).get('/api/users/me')
      .set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(profile.body.data.user).not.toHaveProperty('password');
  });
});
