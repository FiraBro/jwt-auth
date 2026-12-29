const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
const LOGOUT_SIGNAL_KEY = 'jwt-auth:logout';
const REFRESH_LOCK_NAME = 'jwt-auth:refresh';

let accessToken = null;
let tokenRevision = 0;
let refreshPromise = null;
let refreshRetryTimer = null;
let logoutChannel = null;
let storageListener = null;
const logoutSubscribers = new Set();

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function setAccessToken(token) {
  accessToken = token || null;
  tokenRevision += 1;
}

export function getAccessToken() {
  return accessToken;
}

function notifyLogout() {
  if (refreshRetryTimer) clearTimeout(refreshRetryTimer);
  refreshRetryTimer = null;
  setAccessToken(null);
  for (const subscriber of logoutSubscribers) subscriber();
}

function ensureLogoutSync() {
  if (typeof window === 'undefined') return;
  if (logoutSubscribers.size === 1 && typeof BroadcastChannel !== 'undefined') {
    logoutChannel = new BroadcastChannel('jwt-auth-session');
    logoutChannel.onmessage = (event) => {
      if (event.data?.type === 'logout') notifyLogout();
    };
  }
  if (logoutSubscribers.size === 1) {
    storageListener = (event) => {
      if (event.key === LOGOUT_SIGNAL_KEY && event.newValue) notifyLogout();
    };
    window.addEventListener('storage', storageListener);
  }
}

export function subscribeToLogout(listener) {
  logoutSubscribers.add(listener);
  ensureLogoutSync();
  return () => {
    logoutSubscribers.delete(listener);
    if (logoutSubscribers.size === 0) {
      logoutChannel?.close();
      logoutChannel = null;
      if (storageListener && typeof window !== 'undefined') {
        window.removeEventListener('storage', storageListener);
        storageListener = null;
      }
    }
  };
}

export function logoutEverywhere() {
  notifyLogout();
  logoutChannel?.postMessage({ type: 'logout' });
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOGOUT_SIGNAL_KEY, `${Date.now()}-${Math.random()}`);
    } catch {
      // BroadcastChannel still covers supported browsers when storage is unavailable.
    }
  }
}

function readableMessage(status, serverMessage) {
  if (status === 400) return 'Please check the details and try again.';
  if (status === 401) return serverMessage || 'Your session has expired. Please sign in again.';
  if (status === 409) return serverMessage || 'An account with this email already exists.';
  if (status === 429) return 'Too many attempts. Wait a little and try again.';
  if (status === 503) return 'The service is busy. Your session will be retried shortly.';
  return serverMessage || 'Something went wrong. Please try again.';
}

async function readResponse(response) {
  const payload = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      readableMessage(response.status, payload?.error?.message),
      response.status,
      payload?.error?.code,
    );
  }
  return payload.data;
}

async function send(path, options = {}) {
  const { auth = true, token, retryOn401 = true, ...fetchOptions } = options;
  const currentToken = token ?? accessToken;
  const headers = new Headers(fetchOptions.headers ?? {});
  if (fetchOptions.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (auth && currentToken) headers.set('Authorization', `Bearer ${currentToken}`);

  return fetch(`${API_URL}${path}`, {
    ...fetchOptions,
    headers,
    credentials: 'include',
  });
}

export function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;

  const performRefresh = async () => {
    const startingRevision = tokenRevision;
    const refreshRequest = async () => {
      const response = await send('/auth/refresh', { method: 'POST', auth: false, retryOn401: false });
      const result = await readResponse(response);
      if (!result?.accessToken) throw new ApiError('Refresh response did not include an access token.', 500);
      if (tokenRevision !== startingRevision) {
        if (accessToken) return accessToken;
        throw new ApiError('The authentication session ended during refresh.', 401, 'INVALID_TOKEN');
      }
      setAccessToken(result.accessToken);
      return result.accessToken;
    };

    try {
      if (globalThis.navigator?.locks?.request) {
        return await globalThis.navigator.locks.request(REFRESH_LOCK_NAME, { mode: 'exclusive' }, refreshRequest);
      }
      return await refreshRequest();
    } catch (error) {
      if (error?.status === 401 && tokenRevision === startingRevision) logoutEverywhere();
      if (tokenRevision !== startingRevision && accessToken) return accessToken;
      throw error;
    }
  };

  refreshPromise = performRefresh().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

function retryRefreshLater() {
  if (refreshRetryTimer) return;
  refreshRetryTimer = setTimeout(() => {
    refreshRetryTimer = null;
    refreshAccessToken().catch(() => {});
  }, 2500);
}

export async function request(path, options = {}) {
  const { auth = true, retryOn401 = true } = options;
  const response = await send(path, options);
  if (response.status === 401 && auth && retryOn401) {
    let freshToken;
    try {
      freshToken = await refreshAccessToken();
    } catch (error) {
      if (error?.status === 503) retryRefreshLater();
      throw error;
    }
    const retryResponse = await send(path, { ...options, token: freshToken, retryOn401: false });
    return readResponse(retryResponse);
  }
  return readResponse(response);
}
