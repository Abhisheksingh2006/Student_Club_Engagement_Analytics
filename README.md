# Student Club Engagement Analytics & Participation Recommendation Manager

A MERN-based web platform for managing college clubs, events, attendance, engagement analytics, and personalized recommendations.

## Current status

**Feature 1 (completed): Project setup + Authentication & Authorization**
- Express + MongoDB backend scaffold
- User model with role support (`student`, `manager`, `admin`)
- JWT authentication (httpOnly cookie + Bearer token support)
- Password hashing with bcrypt
- Auth endpoints: register, login, logout, current user (`/me`)
- Password reset flow (token-based) and change-password endpoint
- Profile update endpoint
- Role-based authorization middleware (`protect`, `authorize`)
- React (Vite) frontend scaffold with login/register/dashboard flow

**Feature 2 (completed): Club Management & Memberships**
- Club model (name, description, category, tags, logo, manager, status)
- Membership model with duplicate-join prevention (unique student+club)
- Club APIs: create, list (search/filter/pagination), details, update, deactivate
- Join/leave club endpoints for students (with inactive-club and duplicate checks)
- Club members endpoint for managers/admins
- "My clubs" endpoint for students
- Basic admin user-management endpoints (list users, update role/status) to support manager assignment
- Frontend: clubs browse/search page, club detail with join/leave, admin create-club page, dashboard "My clubs" section

**Feature 3 (completed): Event Management & Registrations**
- Event model (title, description, club, date/time, venue, category, deadline, capacity, status)
- Registration model with duplicate-registration prevention (unique student+event)
- Event APIs: create (admin/assigned manager), list (search/club/status/upcoming/past/pagination), details, update, cancel
- Registration APIs: register (deadline + capacity + cancelled-event checks), cancel, list event participants (manager/admin), "my registrations" for students
- Event cancellation auto-cancels outstanding registrations
- Frontend: events browse page (upcoming/past/search), event detail with register/cancel, create-event page (admin/manager), dashboard "My upcoming events" section

**Feature 4 (completed): Attendance & Feedback**
- Attendance model (student, event, club, present/absent, markedBy/markedAt) with duplicate prevention (unique student+event)
- Feedback model (1–5 rating + comment, one entry per student per event)
- Attendance APIs: mark/bulk-mark (admin/assigned manager, requires active registration), event attendance + summary, student attendance history with percentage
- Feedback APIs: submit (student, registered participants only, only after event ends), event feedback with average/rating distribution/own-entry flag, my feedback
- Frontend: manager attendance panel on event detail (present/absent dropdowns + bulk save), feedback form with star rating, feedback list with average/distribution, dashboard attendance history with present %

**Feature 5 (completed): Engagement Analytics & Scoring**
- Engagement score engine per PRD: `Score = 0.5×AttendanceRate + 0.3×ParticipationFrequency + 0.2×FeedbackActivity` (all normalized 0–100; weights/benchmark configurable via env)
- Batch computation with 3 queries total (no N+1), cold-start students score 0
- Analytics APIs (role-scoped: admin = college-wide, manager = own clubs):
  - `GET /api/analytics/overview` — totals, avg engagement, attendance %, club-wise participation, monthly participation (6 months), top-5 event popularity
  - `GET /api/analytics/clubs` — members, events, registrations, attendance %, avg rating per club
  - `GET /api/analytics/students` — paginated student table with engagement + attendance + clubs joined
  - `GET /api/analytics/engagement` — student's own score/breakdown (self), or list/single with summary for managers/admins
- Frontend (Recharts): student engagement score ring with weighted component bars; admin/manager analytics dashboard with stat cards, club-wise participation chart, monthly participation chart, event popularity chart, club comparison table

**Feature 6 (completed): Recommendation Engine & At-Risk Alerts**
- Recommendation engine (PRD Module 8):
  - Content-based score: cosine similarity between student interests and club tags
  - Collaborative score: average Jaccard similarity between the student's memberships and the club's members' memberships
  - Hybrid ranking: `λ × content + (1-λ) × collaborative` (λ configurable via `RECOMMENDATION_LAMBDA`, default 0.7)
  - Event recommendations: hybrid of club-tag interest match + normalized popularity
  - Rules enforced: never recommend joined clubs / registered events, never inactive clubs, popularity fallback for cold start, human-readable reason per recommendation
- At-risk identification (PRD Module 9): students flagged when engagement < `AT_RISK_ENGAGEMENT_THRESHOLD` (default 50) OR no attendance in `AT_RISK_INACTIVE_DAYS` (default 30); manager-scoped to their clubs; returns score, last attendance, clubs joined, and reasons
- Frontend: student "Recommended for you" panel (clubs + events with match % and reasons); admin/manager "At-risk students" panel with reason badges

**Feature 7 (completed): Testing, Deployment & Documentation (Phase 8)**
- Automated integration test suite (`server/tests/api.test.js`, Node test runner + Supertest + in-memory MongoDB) covering every PRD §10 test case TC01–TC10 — 10/10 passing
- Server refactored into `src/app.js` (Express app export) + `src/index.js` (boot) so tests can import the app without starting a listener
- Deployment configs: `client/vercel.json` (Vercel SPA + `/api` proxy to Render) and `render.yaml` (Render web service blueprint with health check and env vars)
- Documentation polish: testing and deployment guides below, complete API reference, env-tuning reference in `server/.env.example`

See the full product requirements in [`docs/PRD`](docs/PRD).

## Tech stack

- **Frontend:** React (Vite)
- **Backend:** Node.js, Express.js
- **Database:** MongoDB (Mongoose)
- **Auth:** JWT + bcrypt

## Project structure

```text
client/   # React frontend
server/   # Express API
docs/     # Product requirements
```

## Getting started

### Prerequisites
- Node.js (v18+ recommended)
- MongoDB running locally or a MongoDB Atlas URI

### 1) Backend setup

```bash
cd server
npm install
cp .env.example .env
# edit .env with your MongoDB URI and JWT secret
npm run dev
```

The API runs on `http://localhost:5000` by default.

### 2) Frontend setup

```bash
cd client
npm install
npm run dev
```

No `.env` file is required for the frontend — `client/.env.example` documents
the single optional variable (`VITE_API_URL`, defaults to `/api`).

The app runs on `http://localhost:5173` and proxies `/api` requests to the backend.

### Environment variables

Only **one** `.env` file is needed: `server/.env` (copy from `server/.env.example`).
The frontend needs none in development (Vite proxies `/api`); in production it
optionally reads `VITE_API_URL` and defaults to `/api`.

| Variable | Required? | Default | Purpose |
|---|---|---|---|
| `MONGO_URI` | **Yes** | — | MongoDB connection string (server refuses to start without it) |
| `JWT_SECRET` | **Yes** | — | Signs JWTs (login fails without it) |
| `PORT` | No | `5000` | API port |
| `CLIENT_URL` | No | `http://localhost:5173` | CORS origin for the frontend |
| `NODE_ENV` | No | `development` | `production` enables secure cookies / hides reset tokens |
| `JWT_EXPIRES_IN` | No | `7d` | Token lifetime |
| `ENGAGEMENT_ATTENDANCE_WEIGHT` | No | `0.5` | Engagement score (Module 7) |
| `ENGAGEMENT_PARTICIPATION_WEIGHT` | No | `0.3` | Engagement score (Module 7) |
| `ENGAGEMENT_FEEDBACK_WEIGHT` | No | `0.2` | Engagement score (Module 7) |
| `ENGAGEMENT_PARTICIPATION_BENCHMARK` | No | `10` | Events in window = 100% participation |
| `RECOMMENDATION_LAMBDA` | No | `0.7` | Hybrid λ: content vs collaborative (Module 8) |
| `AT_RISK_ENGAGEMENT_THRESHOLD` | No | `50` | Flag score below this (Module 9) |
| `AT_RISK_INACTIVE_DAYS` | No | `30` | Flag with no attendance this long (Module 9) |

On Render, set these in the dashboard instead of a file (`JWT_SECRET` is
auto-generated by `render.yaml`; only `MONGO_URI` must be pasted in manually).

## Testing

The backend ships with an automated integration suite that runs the PRD §10
test cases against the real Express app and an in-memory MongoDB
(`mongodb-memory-server`) — no local MongoDB install required:

```bash
cd server
npm install
npm test
```

| Test ID | Test case | Covered by |
|---|---|---|
| TC01 | Login with wrong password → access denied | `TC01: login with wrong password is denied` |
| TC02 | Student creates a club → access denied | `TC02: student cannot create a club` |
| TC03 | Manager creates an event → event created | `TC03: manager creates an event for their club` |
| TC04 | Student joins a club twice → duplicate prevented | `TC04: joining the same club twice is prevented` |
| TC05 | Student registers twice for event → duplicate prevented | `TC05: registering twice for the same event is prevented` |
| TC06 | Manager marks attendance → attendance saved | `TC06: manager marks attendance for a registered student` |
| TC07 | Attendance marked twice → duplicate prevented | `TC07: marking attendance twice does not create duplicates` |
| TC08 | Student opens manager dashboard → access denied | `TC08: student cannot access staff-only dashboards` |
| TC09 | New student opens recommendations → interest-based suggestions | `TC09: new student gets interest-based recommendations` |
| TC10 | Manager views at-risk students → relevant alerts displayed | `TC10: manager sees at-risk students for their clubs` |

**Evaluation metrics (honest status):** duplicate-prevention and role-based
access enforcement are verified by the suite (zero duplicate attendance
records, correct 401/403 enforcement). Recommendation Precision@5 / Recall@5
require a labelled test dataset and are therefore *not* claimed as achieved —
they remain open measurements per PRD §10.

## Deployment

The PRD targets **Vercel (frontend) + Render (backend)**:

### 1) Backend on Render
1. Create a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster and copy the connection string.
2. Fork/push this repo to GitHub, then in Render: **New → Blueprint** and select the repo — `render.yaml` provisions the `student-club-api` service (Node, `server/` root, health check `/api/health`).
3. Set the `MONGO_URI` environment variable (marked `sync: false`) to your Atlas string; `JWT_SECRET` is auto-generated.
4. Note the service URL, e.g. `https://student-club-api.onrender.com`.

### 2) Frontend on Vercel
1. In Vercel: **New Project** → import the repo → set **Root Directory** to `client` (framework: Vite, build `npm run build`, output `dist`).
2. `client/vercel.json` already proxies `/api/*` to `https://student-club-api.onrender.com` and rewrites all other routes to `index.html` (SPA). If your Render service name differs, update the destination URL in that file.
3. Deploy — the app talks to the API through the same-origin `/api` proxy, so no CORS configuration is needed.

### 3) Verify
- `https://<your-api>.onrender.com/api/health` → `{"status":"ok"}`
- Register a student, then create manager/admin accounts directly in Atlas (public registration only creates students) to view the staff dashboards.

## API (implemented)

### Auth
| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/auth/register` | Register a student account | Public |
| POST | `/api/auth/login` | Login | Public |
| POST | `/api/auth/logout` | Logout | Public |
| GET | `/api/auth/me` | Get current user | Private |
| POST | `/api/auth/forgot-password` | Generate password reset token | Public |
| POST | `/api/auth/reset-password/:token` | Reset password using token | Public |

### Users
| Method | Endpoint | Description | Auth |
|---|---|---|---|
| PATCH | `/api/users/profile` | Update own profile | Private |
| PATCH | `/api/users/change-password` | Change password | Private |
| GET | `/api/users` | List users (search/filter by role) | Admin |
| PATCH | `/api/users/:id/role` | Update user role / active status | Admin |

### Clubs
| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/clubs` | Create a club (assign manager) | Admin |
| GET | `/api/clubs` | List clubs (search/category/status/pagination) | Private |
| GET | `/api/clubs/mine` | Get logged-in student's joined clubs | Student |
| GET | `/api/clubs/:id` | Get club details + membership status | Private |
| PATCH | `/api/clubs/:id` | Update club | Admin / Assigned Manager |
| DELETE | `/api/clubs/:id` | Deactivate club | Admin |
| POST | `/api/clubs/:id/join` | Join a club | Student |
| DELETE | `/api/clubs/:id/leave` | Leave a club | Student |
| GET | `/api/clubs/:id/members` | List club members | Admin / Assigned Manager |

### Events
| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/events` | Create event (for owned club) | Admin / Assigned Manager |
| GET | `/api/events` | List events (search/club/status/upcoming/past/pagination) | Private |
| GET | `/api/events/mine` | Logged-in student's registrations | Student |
| GET | `/api/events/:id` | Get event details + registration status | Private |
| PATCH | `/api/events/:id` | Update event | Admin / Assigned Manager |
| DELETE | `/api/events/:id` | Cancel event (and its registrations) | Admin / Assigned Manager |
| POST | `/api/events/:id/register` | Register for event | Student |
| DELETE | `/api/events/:id/register` | Cancel own registration | Student |
| GET | `/api/events/:id/registrations` | List event participants | Admin / Assigned Manager |

### Attendance & Feedback
| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/attendance` | Mark attendance (single or bulk, upsert) | Admin / Assigned Manager |
| GET | `/api/attendance/:eventId` | Event attendance + present/absent summary | Admin / Assigned Manager |
| GET | `/api/attendance/student/:studentId` | Student attendance history + percentage | Self / Manager / Admin |
| POST | `/api/feedback` | Submit event rating + comment | Student (registered, post-event) |
| GET | `/api/feedback/event/:eventId` | Event feedback, average & distribution | Private |
| GET | `/api/feedback/mine` | Own feedback history | Student |

### Analytics
| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/analytics/overview` | Dashboard overview + participation charts data | Admin / Manager (scoped) |
| GET | `/api/analytics/clubs` | Per-club engagement & participation stats | Admin / Manager (scoped) |
| GET | `/api/analytics/students` | Student analytics table (engagement, attendance) | Admin / Manager (scoped) |
| GET | `/api/analytics/engagement` | Engagement score(s): self for students, list/single for staff | Private (role-scoped) |
| GET | `/api/analytics/at-risk` | At-risk students with reasons + last attendance | Admin / Manager (scoped) |

### Recommendations
| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/recommendations/clubs` | Hybrid club recommendations with scores + reasons | Student |
| GET | `/api/recommendations/events` | Hybrid event recommendations with scores + reasons | Student |
| GET | `/api/health` | Health check | Public |

## Notes
- Public registration creates `student` accounts by default.
- In non-production environments, the forgot-password response includes the reset token to allow local testing without email setup.
- All PRD phases (1–8) are implemented: setup/auth, clubs, events, attendance/feedback, analytics, recommendations/at-risk, and testing/deployment/docs.
- Demo note (local mock API only): logging in with an email starting with `admin` (e.g. `admin@college.edu`) or `manager` (e.g. `manager@college.edu`) gives an admin/manager demo session to view the analytics dashboard; any other email logs in as the student demo user.
