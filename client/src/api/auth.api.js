import { request } from './http.js';

export const authApi = {
  register: (details) => request('/auth/register', { method: 'POST', body: JSON.stringify(details) }),
  me: (token) => request('/users/me', { token }),
};
