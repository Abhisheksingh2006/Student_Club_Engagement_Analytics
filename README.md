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

## API (auth module)

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/auth/register` | Register a student account | Public |
| POST | `/api/auth/login` | Login | Public |
| POST | `/api/auth/logout` | Logout | Public |
| GET | `/api/auth/me` | Get current user | Private |
| POST | `/api/auth/forgot-password` | Generate password reset token | Public |
| POST | `/api/auth/reset-password/:token` | Reset password using token | Public |
| PATCH | `/api/users/profile` | Update profile | Private |
| PATCH | `/api/users/change-password` | Change password | Private |
| GET | `/api/health` | Health check | Public |

## Notes
- Public registration creates `student` accounts by default.
- In non-production environments, the forgot-password response includes the reset token to allow local testing without email setup.
- Next planned modules (per PRD): club management, events, attendance, analytics, recommendations.
