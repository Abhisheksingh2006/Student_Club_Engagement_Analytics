/**
 * Development entrypoint: boots an in-memory MongoDB (mongodb-memory-server),
 * seeds rich demo data, then starts the real API server (src/index.js).
 *
 *   cmd /c npm run demo        (from server/)
 *
 * Everything the app needs from the environment is defaulted here BEFORE the
 * server module is imported, so no .env file is required for the demo path.
 */
import { MongoMemoryServer } from "mongodb-memory-server";

const setDefault = (key, value) => {
  if (process.env[key] === undefined || process.env[key] === "") {
    process.env[key] = value;
  }
};

setDefault("NODE_ENV", "development");
setDefault("PORT", "5000");
setDefault("CLIENT_URL", "http://localhost:5173");
setDefault("JWT_SECRET", "demo-only-secret-do-not-use-in-production");
setDefault("JWT_EXPIRES_IN", "7d");

// --- In-memory MongoDB -----------------------------------------------------
console.log("[demo] Starting in-memory MongoDB (first run may download a binary)...");
const mongod = await MongoMemoryServer.create();
process.env.MONGO_URI = mongod.getUri();
console.log(`[demo] In-memory MongoDB ready: ${process.env.MONGO_URI}`);

// Graceful shutdown: stop mongod when the process is signalled.
const shutdown = async () => {
  try {
    await mongod.stop();
  } catch {
    /* ignore */
  }
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// --- Seed BEFORE the server opens its connection (seed owns its own
//     connection and disconnects again, so there is no race) -----------------
const { seed, DEMO_ACCOUNTS, DEMO_PASSWORD } = await import("./seed.js");
await seed(process.env.MONGO_URI);

// --- Boot the real server --------------------------------------------------
await import("../src/index.js");
// Give app.listen a beat before printing the banner.
await new Promise((resolve) => setTimeout(resolve, 500));

const port = process.env.PORT;
const line = "=".repeat(64);
console.log(
  [
    "",
    line,
    " Student Club Engagement Analytics — DEMO SERVER",
    line,
    ` API:       http://localhost:${port}/api  (health: /api/health)`,
    ` Frontend:  ${process.env.CLIENT_URL}  (CORS origin)`,
    ` Password:  ${DEMO_PASSWORD}   (same for every account below)`,
    "",
    " Demo accounts:",
    ...DEMO_ACCOUNTS.map(
      (a) => `   ${a.role.padEnd(8)} ${a.email.padEnd(30)} ${a.name}`
    ),
    line,
    "",
  ].join("\n")
);
