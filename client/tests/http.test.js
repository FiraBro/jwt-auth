import { afterEach, describe, expect, it, vi } from 'vitest';
import { request, setAccessToken } from '../src/api/http.js';

const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

describe('authenticated request refresh coordination', () => {
  afterEach(() => {
    setAccessToken(null);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses one refresh for simultaneous protected 401 responses', async () => {
    let protectedCalls = 0;
    let refreshCalls = 0;
    vi.stubGlobal('fetch', vi.fn(async (url, options) => {
      const path = new URL(url).pathname;
      if (path === '/api/auth/refresh') {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 30));
        return jsonResponse({ data: { accessToken: 'fresh-access-token' } });
      }
      if (path === '/api/users/me') {
        protectedCalls += 1;
        expect(options.credentials).toBe('include');
        if (options.headers.get('Authorization') === 'Bearer fresh-access-token') {
          return jsonResponse({ data: { user: { id: 'u1', email: 'ada@example.com' } } });
        }
        return jsonResponse({ error: { code: 'INVALID_TOKEN', message: 'Invalid or expired access token' } }, 401);
      }
      throw new Error(`Unexpected request: ${path}`);
    }));
    setAccessToken('expired-access-token');

    const responses = await Promise.all([
      request('/users/me'),
      request('/users/me'),
    ]);

    expect(refreshCalls).toBe(1);
    expect(protectedCalls).toBe(4);
    expect(responses.map((result) => result.user.id)).toEqual(['u1', 'u1']);
  });
});
