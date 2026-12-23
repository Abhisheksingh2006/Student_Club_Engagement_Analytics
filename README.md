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
| GET | `/api/health` | Health check | Public |

## Notes
- Public registration creates `student` accounts by default.
- In non-production environments, the forgot-password response includes the reset token to allow local testing without email setup.
- Next planned modules (per PRD): analytics & engagement scoring, recommendations, at-risk alerts.
