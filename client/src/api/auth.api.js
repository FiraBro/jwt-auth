import { refreshAccessToken, request } from './http.js';

export const authApi = {
  register: (details) => request('/auth/register', {
    method: 'POST', auth: false, retryOn401: false, body: JSON.stringify(details),
  }),
  login: (details) => request('/auth/login', {
    method: 'POST', auth: false, retryOn401: false, body: JSON.stringify(details),
  }),
  refresh: refreshAccessToken,
  logout: () => request('/auth/logout', { method: 'POST', auth: false, retryOn401: false }),
  me: () => request('/users/me'),
};
