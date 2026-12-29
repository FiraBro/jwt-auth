# JWT Auth

A reusable JWT authentication starter with an Express, MongoDB, and Mongoose API plus a React and Vite client. It includes account registration, login, refresh-token rotation, logout, and protected user routes.

## Requirements

- Node.js 20.19.0 or newer
- MongoDB

## Environment variables

Copy `server/.env.example` to `server/.env` and set:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Set to `production` to enable secure refresh cookies. |
| `PORT` | API port; defaults to `4000`. |
| `MONGODB_URI` | MongoDB connection string. |
| `JWT_ACCESS_SECRET` | Unique access-token signing secret, at least 32 characters. |
| `JWT_REFRESH_SECRET` | Different refresh-token signing secret, at least 32 characters. |
| `CLIENT_URL` | The one browser origin allowed by CORS, including scheme and port. |

The client reads `client/.env`. Set `VITE_API_URL` to the API base URL, for example `http://localhost:4000/api`. Vite exposes `VITE_*` values to browser code, so do not put secrets in client environment variables.

## Run locally

Start MongoDB, then run the API:

```sh
cd server
npm install
npm run dev
```

In another terminal, run the client:

```sh
cd client
npm install
npm run dev
```

Open the Vite URL, usually `http://localhost:5173`. Set `CLIENT_URL` to that exact origin. The API enables credentialed CORS and the client sends credentials so the refresh cookie is included.

## API endpoints

All JSON responses are wrapped in a `data` field. Errors use an `error` object.

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Public; creates a user and starts a session. |
| `POST` | `/api/auth/login` | Public; starts a session. |
| `POST` | `/api/auth/refresh` | Public with the refresh cookie; rotates it and returns a new access token. |
| `POST` | `/api/auth/logout` | Public with the refresh cookie; revokes its token family. Missing cookie is okay. |
| `GET` | `/api/users/me` | Any logged-in user; requires `Authorization: Bearer <access-token>`. |
| `GET` | `/api/users` | Admin only; requires the same Bearer header. |

Access tokens are returned in JSON and expire after 15 minutes. Refresh tokens expire after 7 days and are stored only as SHA-256 hashes in MongoDB. The browser receives the refresh token as an `httpOnly`, `SameSite=Strict` cookie at `/api/auth`, with `Secure` enabled in production. Login, registration, and refresh are rate limited.

### Example requests

Register an account:

```sh
curl -i -c cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada Lovelace","email":"ada@example.com","password":"correct-horse-42"}' \
  http://localhost:4000/api/auth/register
```

Login and save the refresh cookie:

```sh
curl -i -c cookies.txt \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"correct-horse-42"}' \
  http://localhost:4000/api/auth/login
```

Use the returned access token for a protected request:

```sh
curl -H 'Authorization: Bearer ACCESS_TOKEN' http://localhost:4000/api/users/me
```

Refresh using the saved cookie; replace `ACCESS_TOKEN` with the new response value:

```sh
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:4000/api/auth/refresh
```

Logout revokes the refresh-token family and clears the cookie:

```sh
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:4000/api/auth/logout
```

## Integrate into another Express app

1. Copy the server `src/` module and install its dependencies. Provide the required server environment variables.
2. Connect Mongoose before accepting requests, then mount the routers:

   ```js
   import authRoutes from './src/routes/auth.routes.js';
   import userRoutes from './src/routes/user.routes.js';

   app.use('/api/auth', authRoutes);
   app.use('/api/users', userRoutes);
   ```

3. Protect an application route with the supplied middleware:

   ```js
   import { requireAuth } from './src/middlewares/auth.js';
   import { requireRole } from './src/middlewares/role.js';

   app.get('/api/admin/reports', requireAuth, requireRole('admin'), reportsController);
   ```

   `requireAuth` puts the verified token claims on `req.auth`. `requireRole()` checks the role claim. Never accept a role from registration or other user-controlled request data.

4. For the React client, copy `client/src/api/http.js`, `auth.api.js`, and `AuthContext.jsx`, configure `VITE_API_URL`, and wrap the router in `AuthProvider`. Use `ProtectedRoute` around authenticated pages. Keep the API origin and `CLIENT_URL` aligned so credentialed cookies work.

## Make the first admin

Register the account normally, then promote it directly in MongoDB using a trusted administrative shell. Mongoose stores users in the `users` collection:

```js
db.users.updateOne(
  { email: 'owner@example.com' },
  { $set: { role: 'admin' } }
)
```

Sign out and sign in again after promotion so the new access token includes the admin role. Never expose this database update as a public API.

## Session behavior

The client keeps access tokens in memory only. On page load it calls the refresh endpoint to restore the session. When protected requests receive a 401, the client coordinates one refresh per tab and uses the Web Locks API to serialize refreshes across tabs. A temporary 503 from refresh is retried later without logging the user out. Logout clears in-memory state in all open tabs.

Access tokens are stateless and remain valid for up to 15 minutes after logout. Logout revokes the refresh-token family, preventing further refreshes; it does not revoke already-issued access tokens.
