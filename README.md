# LifeLink - Blood Donation Management

LifeLink connects hospitals that urgently need blood with nearby registered donors. A hospital raises a
request (blood group, units, urgency); the server finds matching, eligible donors in the same city and
**alerts the ones who are online instantly** over Socket.IO. Donors accept or decline, and the hospital
confirms the donation, which starts the donor's waiting period.

**Stack:** MongoDB, Express, React, Node.js (MERN) + Socket.IO

| Backend | Frontend |
| --- | --- |
| express, mongoose, dotenv, bcrypt, jsonwebtoken, socket.io | react, react-router-dom, Fetch API, Context API, socket.io-client (Vite for tooling) |

## Features

- **Roles:** donor, hospital, admin (role-based access control on the API and in the UI)
- **Donor registration** with blood group, city and last donation date
- **Hospital blood requests** with group, units and urgency (normal / urgent / critical)
- **Donor matching query:** same blood group + same city + available + eligible by last donation date
- **Live alerts** to matching donors who are online; the donor accepts or declines, and the hospital is notified live
- **Donation tracking:** the hospital marks a donation as completed, which updates units fulfilled, closes the
  request when it is full, and resets the donor's last donation date
- **Statistics with aggregation:** stock and demand per blood group, per-request response counts, admin overview
- **Admin panel:** search, deactivate/activate and delete users

### Donor eligibility rule

A donor can donate again `DONATION_GAP_DAYS` (default **90**) after their last donation. A donor who has never
donated is eligible. Only donors who are *available* and *eligible* are matched and alerted.

## Project structure

```
lifelink/
  backend/
    config/        env.js (validated .env), db.js, socket.js (Socket.IO + JWT handshake)
    controllers/   auth, donor, request, response, stats, admin
    middleware/    auth.js (protect + authorize), errorHandler.js, cors.js
    models/        User, Donor, Request, Response
    routes/        one router per resource
    utils/         ApiError, asyncHandler, tokens, eligibility, matching, notify, constants
    scripts/       seedAdmin.js
    app.js         Express app (middleware + routes + error handling)
    server.js      HTTP server + Socket.IO
  frontend/
    src/api/       client.js (fetch wrapper with automatic token refresh)
    src/context/   AuthContext, SocketContext
    src/components Navbar, ProtectedRoute, Toasts, BloodStats
    src/pages/     Login, Register, DonorDashboard, HospitalDashboard, RequestDetail, AdminDashboard
  postman/         LifeLink.postman_collection.json
  docs/            ER_DIAGRAM.md
```

## Setup

**Prerequisites:** Node.js 18+ and MongoDB (local, or a free MongoDB Atlas cluster).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # then edit .env (see the table below)
npm run seed:admin          # creates the admin account (admin accounts cannot be self-registered)
npm run dev                 # API + Socket.IO on http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

In development the Vite dev server proxies `/api` and `/socket.io` to `localhost:5000`, so the frontend needs no
environment variables locally.

### 3. Try it

1. Log in as the admin (`ADMIN_EMAIL` / `ADMIN_PASSWORD` from your `.env`).
2. In a normal window, register a **hospital** (e.g. city *Gurugram*).
3. In a private/incognito window, register a **donor** with blood group *O+* in the same city. Stay on the dashboard.
4. As the hospital, raise an *O+* request. The donor's window shows a live alert immediately.
5. The donor accepts; the hospital sees the response live, opens **Manage** and clicks **Mark donated**.

## Environment variables

### `backend/.env` (never committed; `.env.example` is)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `MONGO_URI` | yes | - | MongoDB connection string |
| `JWT_ACCESS_SECRET` | yes | - | Secret for access tokens |
| `JWT_REFRESH_SECRET` | yes | - | Secret for refresh tokens (must differ from the access secret) |
| `ACCESS_TOKEN_EXPIRES` | no | `15m` | Access token lifetime |
| `REFRESH_TOKEN_EXPIRES` | no | `7d` | Refresh token lifetime |
| `PORT` | no | `5000` | HTTP port |
| `NODE_ENV` | no | `development` | `production` hides error stack traces |
| `CLIENT_URL` | no | `http://localhost:5173` | Allowed frontend origin(s) for CORS and Socket.IO, comma separated |
| `DONATION_GAP_DAYS` | no | `90` | Days a donor must wait between donations |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | seed only | see `.env.example` | Account created by `npm run seed:admin` |

Generate strong secrets with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

### `frontend/.env` (production builds only)

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Backend REST base URL including `/api`, e.g. `https://lifelink-api.onrender.com/api` |
| `VITE_SOCKET_URL` | Backend origin for Socket.IO, e.g. `https://lifelink-api.onrender.com` |

## Authentication design

- Passwords are hashed with **bcrypt** (12 rounds) in a Mongoose `pre('save')` hook and never returned (`select: false`).
- **Access token** (JWT, 15 min) is sent as `Authorization: Bearer <token>`.
- **Refresh token** (JWT, 7 days) is stored on the server only as a SHA-256 hash (up to 5 devices per user).
- `POST /api/auth/refresh` **rotates** the pair: the used refresh token is invalidated. Presenting an already-used
  token is treated as theft and signs the user out everywhere.
- The React client refreshes silently when it gets a 401 and retries the request once.
- Socket.IO connections must present a valid access token in the handshake.

## API documentation

Base URL: `http://localhost:5000/api`. Protected routes need `Authorization: Bearer <accessToken>`.
Errors always look like `{ "success": false, "message": "...", "details": [...] }`.

### Auth

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | public | Register a `donor` or `hospital`. Donor: `name, email, password, bloodGroup, city, lastDonationDate?, phone?`. Hospital: `name, email, password, phone, city` |
| POST | `/auth/login` | public | `{ email, password }` returns `user, donor?, accessToken, refreshToken` |
| POST | `/auth/refresh` | public | `{ refreshToken }` returns a new token pair |
| POST | `/auth/logout` | public | `{ refreshToken }` revokes that refresh token |
| GET | `/auth/me` | any logged-in user | Current user (+ donor profile) |

### Donors

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/donors/me` | donor | Own donor profile |
| PUT | `/donors/me` | donor | Update `bloodGroup, city, lastDonationDate, isAvailable` |
| GET | `/donors/search?bloodGroup=O%2B&city=Gurugram` | hospital, admin | Eligible donors (no phone numbers), with `online` flag |

### Blood requests

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/requests` | hospital | Create request `{ patientName, bloodGroup, units, urgency?, city?, neededBy?, notes? }`. Returns `matchedDonors` and `notifiedOnline` |
| GET | `/requests/mine` | hospital | Own requests |
| GET | `/requests/open` | donor | Open requests matching the donor's group and city, with `myResponse` |
| GET | `/requests/:id` | owner hospital, admin | One request |
| GET | `/requests/:id/matches` | owner hospital, admin | Matching eligible donors |
| GET | `/requests/:id/responses` | owner hospital, admin | Donor responses (declined donors' phones hidden) |
| POST | `/requests/:id/respond` | donor | `{ status: "accepted" \| "declined", message? }`. Must match the donor's group and city; accepting requires eligibility |
| PATCH | `/requests/:id/cancel` | owner hospital, admin | Cancel an open request |

### Responses

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/responses/mine` | donor | Own response history |
| PATCH | `/responses/:id/complete` | owner hospital, admin | Confirm a donation: counts the unit, may fulfil the request, resets the donor's last donation date |

### Statistics (aggregation)

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/stats/blood-groups` | hospital, admin | Per blood group: available/registered donors, open requests, units pending/fulfilled, shortage |
| GET | `/stats/my-requests` | hospital | Own requests with accepted/declined/completed counts (`$lookup`) |
| GET | `/stats/overview` | admin | Users by role, requests and responses by status |

### Admin

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/admin/users?role=&search=&page=&limit=` | admin | Paginated user list |
| PATCH | `/admin/users/:id/status` | admin | `{ isActive: true \| false }` |
| DELETE | `/admin/users/:id` | admin | Delete a user and their linked data |

### Socket.IO events

Connect with `io(url, { auth: { token: accessToken } })`.

| Event | Sent to | Payload |
| --- | --- | --- |
| `request:new` | matching donors who are online | `requestId, hospitalName, bloodGroup, units, urgency, city, neededBy` |
| `response:new` | the hospital | `requestId, donorName, bloodGroup, status` |
| `donation:completed` | the donor | `requestId, bloodGroup` |

### HTTP status codes used

`200` OK, `201` created, `400` validation / bad input, `401` not authenticated or token invalid/expired,
`403` wrong role or not the owner, `404` not found, `409` conflict (duplicate email, request closed, already donated),
`413` body too large, `500` unexpected server error.

## Testing the API with Postman

1. Start MongoDB, run `npm run seed:admin` and `npm run dev` in `backend/`.
2. In Postman choose **Import** and select `postman/LifeLink.postman_collection.json`.
3. Open the collection, click **Run**, and run all folders in order. 49 requests with test scripts cover the
   happy path plus negative cases (400, 401, 403, 404, 409). Tokens and ids are saved into collection variables
   automatically.
4. If your admin credentials differ from the defaults, edit the `adminEmail` / `adminPassword` collection variables.

## Database design

See [docs/ER_DIAGRAM.md](docs/ER_DIAGRAM.md) for the ER diagram, indexes and aggregation pipelines.

Collections: **User**, **Donor** (1:1 with User), **Request** (many per hospital User), **Response** (links a Request
to a donor User, unique per pair).

## Where each requirement is implemented

| Requirement | Location |
| --- | --- |
| MVC structure | `backend/models`, `controllers`, `routes`, `middleware`, `config` |
| `.env` not committed | `.gitignore`, `backend/.env.example`, `backend/config/env.js` |
| bcrypt + JWT access/refresh | `models/User.js`, `utils/tokens.js`, `controllers/authController.js` |
| Protected + RBAC routes | `middleware/auth.js` (`protect`, `authorize`), all `routes/*.js` |
| Schemas, validation, relationships | `backend/models/*.js` |
| Aggregation + index | `controllers/statsController.js`; indexes in `models/Donor.js`, `Request.js`, `Response.js` |
| Centralised error handling | `middleware/errorHandler.js`, `utils/ApiError.js`, `utils/asyncHandler.js` |
| Socket.IO live alerts | `config/socket.js`, `utils/notify.js`, `controllers/requestController.js`, `frontend/src/context/SocketContext.jsx` |
| React routing, forms, Context, protected pages | `frontend/src/App.jsx`, `pages/*`, `context/*`, `components/ProtectedRoute.jsx` |

## Deployment

1. **Database:** create a free MongoDB Atlas cluster, add a database user, allow network access, copy the connection string.
2. **Backend (Render, Railway, etc.):** root directory `backend`, build command `npm install`, start command `npm start`.
   Set all backend environment variables, with `NODE_ENV=production` and `CLIENT_URL` set to your frontend URL.
   Run `npm run seed:admin` once (for example from the host's shell) to create the admin.
3. **Frontend (Vercel or Netlify):** root directory `frontend`, build command `npm run build`, output directory `dist`.
   Set `VITE_API_URL` and `VITE_SOCKET_URL` to the backend URL. The included `vercel.json` and `public/_redirects`
   make React Router work on refresh.
4. Add the deployed links here:
   - Frontend: [https://webdev3capston-frontend.vercel.app/](https://webdev3capston-frontend.vercel.app/)
   - Backend: _add link_

## Known limitations

- Matching is by exact blood group. Cross-group compatibility (for example O- donors for any patient) is not modelled.
- Donor eligibility uses a single waiting period for everyone, and there is no medical screening.
- Request completion updates several documents without a database transaction (MongoDB transactions need a replica set).
- Live alerts reach donors who are online; offline donors see the request in their dashboard the next time they log in.
