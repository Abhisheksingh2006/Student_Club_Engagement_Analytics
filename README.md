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

The app runs on `http://localhost:5173` and proxies `/api` requests to the backend.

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
- Next: Phase 8 — testing (Postman test cases from PRD §10), deployment (Vercel + Render), and documentation polish.
- Demo note (local mock API only): logging in with an email starting with `admin` (e.g. `admin@college.edu`) or `manager` (e.g. `manager@college.edu`) gives an admin/manager demo session to view the analytics dashboard; any other email logs in as the student demo user.
