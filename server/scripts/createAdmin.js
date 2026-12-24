/**
 * One-time account bootstrap for a fresh database.
 *
 * Public registration only ever creates `student` accounts, so a new
 * deployment needs a way to create its first staff account without
 * hardcoding any data in the repo.
 *
 * Usage:
 *   MONGO_URI=... ADMIN_EMAIL=you@college.edu ADMIN_PASSWORD=... \
 *   node scripts/createAdmin.js [student|manager|admin]
 *
 * Role defaults to `admin`. The script is idempotent: if the email already
 * exists it only upgrades the role if needed and never changes the password.
 */
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import User from "../src/models/User.js";

const role = (process.argv[2] || "admin").toLowerCase();
const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";

const fail = (msg) => {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
};

if (!["student", "manager", "admin"].includes(role)) {
  fail(`Role must be student, manager, or admin (got "${role}")`);
}
if (!email) fail("ADMIN_EMAIL is required");
if (!password || password.length < 6) {
  fail("ADMIN_PASSWORD is required (minimum 6 characters)");
}
if (!process.env.MONGO_URI) fail("MONGO_URI is required");

try {
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected to ${mongoose.connection.name}`);

  const existing = await User.findOne({ email }).select("+password");
  if (existing) {
    if (existing.role !== role) {
      existing.role = role;
      await existing.save({ validateBeforeSave: false });
      console.log(`Updated ${email} role: ${existing.role} -> ${role}`);
    } else {
      console.log(`${email} already exists as ${role} — nothing to do.`);
    }
  } else {
    await User.create({ name: email.split("@")[0], email, password, role });
    console.log(`Created ${role} account: ${email}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
