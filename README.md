# JWT Auth Starter

A small Express, MongoDB, and React starter. Registration is implemented; login, token refresh, and protected profile flows are provided as extension points.

## Requirements

- Node.js 20+
- MongoDB

## Run the server

```sh
cd server
npm install
npm run dev
```

The server reads `server/.env`. Set `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `CLIENT_ORIGIN` before starting it. Registration is available at `POST /api/auth/register`.

## Run the client

```sh
cd client
npm install
npm run dev
```

The client reads `VITE_API_URL` from `client/.env` (defaults to `http://localhost:4000/api`).

## Register request

```json
{ "name": "Ada Lovelace", "email": "ada@example.com", "password": "securepass123" }
```

Successful registration returns `201` with a safe user object and access token. The password is hashed with bcrypt before storage.
