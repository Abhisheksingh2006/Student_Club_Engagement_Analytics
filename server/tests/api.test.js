/**
 * Integration tests for PRD §10 (TC01–TC10).
 * Runs against the real Express app with an in-memory MongoDB.
 *
 *   npm test
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

let app;
let mongod;

// Shared fixtures across the sequential test cases.
const adminEmail = "admin@test.edu";
const managerEmail = "manager@test.edu";
const studentEmail = "student@test.edu";
const newcomerEmail = "newcomer@test.edu";
const password = "password123";

let adminToken;
let managerToken;
let studentToken;
let newcomerToken;
let managerId;
let clubAId; // managed by manager, tags match newcomer interests
let clubBId;
let eventId;
let studentId;
let newcomerId;

const login = (email) =>
  request(app).post("/api/auth/login").send({ email, password });

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  ({ default: app } = await import("../src/app.js"));

  // Seed staff accounts directly (public registration only creates students).
  const User = (await import("../src/models/User.js")).default;
  const admin = await User.create({
    name: "Test Admin",
    email: adminEmail,
    password,
    role: "admin",
  });
  const manager = await User.create({
    name: "Test Manager",
    email: managerEmail,
    password,
    role: "manager",
  });
  managerId = String(manager._id);

  // Register two students through the API.
  const adminLogin = await login(adminEmail);
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.body.token;

  const managerLogin = await login(managerEmail);
  assert.equal(managerLogin.status, 200);
  managerToken = managerLogin.body.token;

  const studentReg = await request(app).post("/api/auth/register").send({
    name: "Test Student",
    email: studentEmail,
    password,
    interests: ["AI", "Coding"],
  });
  assert.equal(studentReg.status, 201);
  studentToken = studentReg.body.token;
  studentId = String(studentReg.body.user._id);

  const newcomerReg = await request(app).post("/api/auth/register").send({
    name: "New Student",
    email: newcomerEmail,
    password,
    interests: ["AI", "Machine Learning"],
  });
  assert.equal(newcomerReg.status, 201);
  newcomerToken = newcomerReg.body.token;
  newcomerId = String(newcomerReg.body.user._id);

  // Two clubs managed by the test manager.
  const clubA = await request(app)
    .post("/api/clubs")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "AI Society",
      description: "A club for AI enthusiasts",
      category: "Technology",
      tags: ["AI", "Machine Learning", "Python"],
      managerId,
    });
  assert.equal(clubA.status, 201);
  clubAId = String(clubA.body.club._id);

  const clubB = await request(app)
    .post("/api/clubs")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Sports Circle",
      description: "A club for sports lovers",
      category: "Sports",
      tags: ["Football"],
      managerId,
    });
  assert.equal(clubB.status, 201);
  clubBId = String(clubB.body.club._id);
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

// --- TC01: Login with wrong password => Access denied --------------------
test("TC01: login with wrong password is denied", async () => {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ email: studentEmail, password: "wrong-password" });
  assert.equal(res.status, 401);
  assert.equal(res.body.message, "Invalid credentials");
  assert.ok(!res.body.token, "no token must be issued");

  // Sanity: correct password still works.
  const ok = await login(studentEmail);
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);
});

// --- TC02: Student creates a club => Access denied -----------------------
test("TC02: student cannot create a club", async () => {
  const res = await request(app)
    .post("/api/clubs")
    .set("Authorization", `Bearer ${studentToken}`)
    .send({
      name: "Hacker Club",
      description: "Should never be created by a student",
      category: "Technology",
      managerId,
    });
  assert.equal(res.status, 403);
  assert.equal(res.body.message, "Forbidden: insufficient permissions");

  const Club = (await import("../src/models/Club.js")).default;
  assert.equal(await Club.countDocuments({ name: "Hacker Club" }), 0);
});

// --- TC03: Manager creates an event => Event created ---------------------
test("TC03: manager creates an event for their club", async () => {
  const res = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({
      title: "Intro to Neural Networks",
      description: "Hands-on workshop",
      clubId: clubAId,
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      venue: "Lab 3",
      category: "Workshop",
      capacity: 30,
    });
  assert.equal(res.status, 201);
  assert.equal(res.body.event.title, "Intro to Neural Networks");
  assert.equal(String(res.body.event.clubId._id), clubAId);
  eventId = String(res.body.event._id);

  // A manager cannot create events for a club they do not manage.
  const User = (await import("../src/models/User.js")).default;
  const otherManager = await User.create({
    name: "Other Manager",
    email: "other-manager@test.edu",
    password,
    role: "manager",
  });
  const otherLogin = await login("other-manager@test.edu");
  const forbidden = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${otherLogin.body.token}`)
    .send({
      title: "Should fail",
      description: "Not my club",
      clubId: clubAId,
      date: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString(),
    });
  assert.equal(forbidden.status, 403);
  assert.ok(otherManager);
});

// --- TC04: Student joins a club twice => Duplicate prevented -------------
test("TC04: joining the same club twice is prevented", async () => {
  const first = await request(app)
    .post(`/api/clubs/${clubAId}/join`)
    .set("Authorization", `Bearer ${studentToken}`);
  assert.equal(first.status, 201);

  const second = await request(app)
    .post(`/api/clubs/${clubAId}/join`)
    .set("Authorization", `Bearer ${studentToken}`);
  assert.equal(second.status, 409);
  assert.equal(second.body.message, "You are already a member of this club");

  const Membership = (await import("../src/models/Membership.js")).default;
  const count = await Membership.countDocuments({
    studentId,
    clubId: clubAId,
    status: "active",
  });
  assert.equal(count, 1, "only one active membership may exist");
});

// --- TC05: Student registers twice for event => Duplicate prevented ------
test("TC05: registering twice for the same event is prevented", async () => {
  const first = await request(app)
    .post(`/api/events/${eventId}/register`)
    .set("Authorization", `Bearer ${studentToken}`);
  assert.equal(first.status, 201);

  const second = await request(app)
    .post(`/api/events/${eventId}/register`)
    .set("Authorization", `Bearer ${studentToken}`);
  assert.equal(second.status, 409);
  assert.equal(second.body.message, "You are already registered for this event");

  const Registration = (await import("../src/models/Registration.js")).default;
  const count = await Registration.countDocuments({ eventId, studentId });
  assert.equal(count, 1, "only one registration may exist");
});

// --- TC06: Manager marks attendance => Attendance saved ------------------
test("TC06: manager marks attendance for a registered student", async () => {
  const res = await request(app)
    .post("/api/attendance")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ eventId, studentId, status: "present" });
  assert.equal(res.status, 200);
  assert.equal(res.body.message, "Attendance saved");
  assert.equal(res.body.attendance.length, 1);
  assert.equal(res.body.attendance[0].status, "present");
});

// --- TC07: Attendance marked twice => Duplicate prevented ----------------
test("TC07: marking attendance twice does not create duplicates", async () => {
  const res = await request(app)
    .post("/api/attendance")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ eventId, studentId, status: "absent" });
  assert.equal(res.status, 200); // upsert updates the existing record

  const Attendance = (await import("../src/models/Attendance.js")).default;
  const count = await Attendance.countDocuments({ eventId, studentId });
  assert.equal(count, 1, "attendance must remain a single record per event+student");

  const record = await Attendance.findOne({ eventId, studentId });
  assert.equal(record.status, "absent", "the second mark updates, not duplicates");

  // Reset to present so later scenarios see a normal attended event.
  record.status = "present";
  await record.save();
});

// --- TC08: Student opens manager dashboard => Access denied --------------
test("TC08: student cannot access staff-only dashboards", async () => {
  const overview = await request(app)
    .get("/api/analytics/overview")
    .set("Authorization", `Bearer ${studentToken}`);
  assert.equal(overview.status, 403);
  assert.equal(overview.body.message, "Forbidden: insufficient permissions");

  const atRisk = await request(app)
    .get("/api/analytics/at-risk")
    .set("Authorization", `Bearer ${studentToken}`);
  assert.equal(atRisk.status, 403);

  const students = await request(app)
    .get("/api/analytics/students")
    .set("Authorization", `Bearer ${studentToken}`);
  assert.equal(students.status, 403);

  // Unauthenticated access is rejected outright.
  const anon = await request(app).get("/api/analytics/overview");
  assert.equal(anon.status, 401);
});

// --- TC09: New student opens recommendations => Interest-based -----------
test("TC09: new student gets interest-based recommendations", async () => {
  // The newcomer joins Sports Circle first — it must be excluded later.
  const join = await request(app)
    .post(`/api/clubs/${clubBId}/join`)
    .set("Authorization", `Bearer ${newcomerToken}`);
  assert.equal(join.status, 201);

  const res = await request(app)
    .get("/api/recommendations/clubs")
    .set("Authorization", `Bearer ${newcomerToken}`);
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.recommendations));
  assert.ok(res.body.recommendations.length > 0, "at least one recommendation");

  const recommendedIds = res.body.recommendations.map((r) => String(r.club._id));
  assert.ok(
    recommendedIds.includes(clubAId),
    "interest-matching club must be recommended"
  );
  assert.ok(
    !recommendedIds.includes(clubBId),
    "already-joined club must be excluded"
  );

  const top = res.body.recommendations.find((r) => String(r.club._id) === clubAId);
  assert.ok(top.reason, "each recommendation carries a reason");
  assert.match(top.reason, /AI|Machine Learning/i);
  assert.ok(top.scores.hybrid > 0, "hybrid score is positive for a match");

  // Staff accounts are not offered student recommendations.
  const staff = await request(app)
    .get("/api/recommendations/clubs")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(staff.status, 403);
});

// --- TC10: Manager views at-risk students => Relevant alerts -------------
test("TC10: manager sees at-risk students for their clubs", async () => {
  const res = await request(app)
    .get("/api/analytics/at-risk")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.atRisk));
  assert.ok(res.body.summary, "summary with thresholds is returned");

  // The test student has no eligible past events yet => score below 50
  // and therefore must be flagged for the manager of their club.
  const flagged = res.body.atRisk.find((r) => String(r.studentId) === studentId);
  assert.ok(flagged, "low-engagement member of the manager's club is flagged");
  assert.ok(flagged.reasons.length > 0, "each alert explains why");
  assert.ok(flagged.engagementScore < 50);

  // A manager only sees students from their own clubs: the newcomer (who
  // joined only Sports Circle, also managed by this manager) is in scope,
  // but a student in no club of theirs must never appear.
  const newcomerFlagged = res.body.atRisk.find(
    (r) => String(r.studentId) === newcomerId
  );
  if (newcomerFlagged) {
    assert.ok(newcomerFlagged.reasons.length > 0);
  }

  // Students may not query at-risk data (covered in TC08), admins may.
  const adminRes = await request(app)
    .get("/api/analytics/at-risk")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(adminRes.status, 200);
  assert.ok(Array.isArray(adminRes.body.atRisk));
});
