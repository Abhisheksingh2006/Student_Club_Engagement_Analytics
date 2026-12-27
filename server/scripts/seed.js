/**
 * Rich demo-data seed for local development (PRD modules 7-9 need data
 * to look alive: engagement scores, recommendations, at-risk flags,
 * 6 months of participation history).
 *
 * Standalone usage (from server/):
 *   MONGO_URI="mongodb://127.0.0.1:27017/club-demo" node scripts/seed.js
 *
 * Programmatic usage:
 *   import { seed } from "./scripts/seed.js";
 *   await seed(mongoUri);   // opens its own connection when none is open
 *
 * The seed is idempotent: if the demo admin account already exists it
 * skips everything, so re-runs never create duplicates.
 *
 * Passwords are hashed exactly the way the auth flow does it
 * (bcryptjs, genSalt(10) + hash — see User model pre("save") hook).
 */
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { pathToFileURL } from "node:url";

import User from "../src/models/User.js";
import Club from "../src/models/Club.js";
import Membership from "../src/models/Membership.js";
import Event from "../src/models/Event.js";
import Registration from "../src/models/Registration.js";
import Attendance from "../src/models/Attendance.js";
import Feedback from "../src/models/Feedback.js";
import { computeEngagementScore } from "../src/utils/engagementScore.js";

export const DEMO_PASSWORD = "Demo@1234";
export const DEMO_ADMIN_EMAIL = "admin@college.edu";
export const DEMO_DOMAIN = "@college.edu";

const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_WINDOW_DAYS = 90; // must match engagementScore.js
const INACTIVE_DAYS = 30; // must match AT_RISK_INACTIVE_DAYS default

// ---------------------------------------------------------------------------
// Deterministic PRNG (mulberry32) so re-seeding a fresh DB is reproducible.
// ---------------------------------------------------------------------------
const mulberry32 = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const rng = mulberry32(20261227);
const rand = (n) => Math.floor(rng() * n);
const pick = (arr) => arr[rand(arr.length)];
const chance = (p) => rng() < p;

// ---------------------------------------------------------------------------
// Demo people
// ---------------------------------------------------------------------------
const MANAGERS = [
  { name: "Kabir Menon", email: "kabir.menon@college.edu", branch: "CSE", semester: 7, interests: ["coding", "ai", "robotics"] },
  { name: "Rhea Iyer", email: "rhea.iyer@college.edu", branch: "ECE", semester: 7, interests: ["dance", "music", "art"] },
  { name: "Arjun Desai", email: "arjun.desai@college.edu", branch: "ME", semester: 8, interests: ["football", "fitness", "volunteering"] },
  { name: "Meera Nair", email: "meera.nair@college.edu", branch: "CE", semester: 6, interests: ["writing", "debate", "photography"] },
];

// profile: "engaged" | "average" | "atrisk"
// atrisk students deliberately get almost no (and no recent) attendance so
// GET /api/analytics/at-risk flags them.
const STUDENTS = [
  // --- 8 engaged (high attendance + feedback) ---
  { name: "Aarav Sharma", email: "aarav.sharma@college.edu", branch: "CSE", semester: 5, profile: "engaged", interests: ["coding", "javascript", "ai", "hackathon"] },
  { name: "Diya Patel", email: "diya.patel@college.edu", branch: "ECE", semester: 3, profile: "engaged", interests: ["robotics", "electronics", "arduino", "coding"] },
  { name: "Rohan Gupta", email: "rohan.gupta@college.edu", branch: "IT", semester: 7, profile: "engaged", interests: ["music", "singing", "dance", "coding"] },
  { name: "Sneha Reddy", email: "sneha.reddy@college.edu", branch: "CSE", semester: 5, profile: "engaged", interests: ["writing", "debate", "literature", "ai"] },
  { name: "Vishal Nair", email: "vishal.nair@college.edu", branch: "ME", semester: 3, profile: "engaged", interests: ["football", "fitness", "sports", "volunteering"] },
  { name: "Ananya Bose", email: "ananya.bose@college.edu", branch: "CE", semester: 6, profile: "engaged", interests: ["painting", "art", "design", "poetry"] },
  { name: "Karan Mehta", email: "karan.mehta@college.edu", branch: "ECE", semester: 2, profile: "engaged", interests: ["coding", "web-development", "open-source", "robotics"] },
  { name: "Pooja Krishnan", email: "pooja.krishnan@college.edu", branch: "CSE", semester: 8, profile: "engaged", interests: ["dance", "music", "cultural", "festival"] },

  // --- 10 average (decent activity, scores hovering just above threshold) ---
  { name: "Imran Sheikh", email: "imran.sheikh@college.edu", branch: "ME", semester: 4, profile: "average", interests: ["football", "cricket", "fitness", "coding"] },
  { name: "Kavya Singh", email: "kavya.singh@college.edu", branch: "IT", semester: 5, profile: "average", interests: ["writing", "poetry", "public-speaking", "literature"] },
  { name: "Nikhil Rao", email: "nikhil.rao@college.edu", branch: "CSE", semester: 3, profile: "average", interests: ["robotics", "automation", "ai", "electronics"] },
  { name: "Ritika Jain", email: "ritika.jain@college.edu", branch: "ECE", semester: 6, profile: "average", interests: ["art", "painting", "craft", "design"] },
  { name: "Sandeep Kumar", email: "sandeep.kumar@college.edu", branch: "CE", semester: 2, profile: "average", interests: ["sports", "athletics", "football", "community"] },
  { name: "Tanvi Acharya", email: "tanvi.acharya@college.edu", branch: "CSE", semester: 4, profile: "average", interests: ["music", "singing", "cultural", "dance"] },
  { name: "Yash Verma", email: "yash.verma@college.edu", branch: "ME", semester: 7, profile: "average", interests: ["coding", "javascript", "hackathon", "web-development"] },
  { name: "Zoya Khan", email: "zoya.khan@college.edu", branch: "IT", semester: 3, profile: "average", interests: ["volunteering", "teaching", "community", "environment"] },
  { name: "Aditya Menon", email: "aditya.menon@college.edu", branch: "ECE", semester: 5, profile: "average", interests: ["electronics", "robotics", "arduino", "automation"] },
  { name: "Meenal Joshi", email: "meenal.joshi@college.edu", branch: "CE", semester: 6, profile: "average", interests: ["literature", "writing", "debate", "poetry"] },

  // --- 4 deliberately low engagement / stale attendance (at-risk) ---
  { name: "Rahul Yadav", email: "rahul.yadav@college.edu", branch: "ME", semester: 4, profile: "atrisk", interests: ["cricket", "football", "fitness", "sports"] },
  { name: "Sana Fernandes", email: "sana.fernandes@college.edu", branch: "CSE", semester: 2, profile: "atrisk", interests: ["photography", "art", "travel", "design"] },
  { name: "Deepak Chauhan", email: "deepak.chauhan@college.edu", branch: "CE", semester: 5, profile: "atrisk", interests: ["volunteering", "environment", "community", "teaching"] },
  { name: "Neha Pillai", email: "neha.pillai@college.edu", branch: "IT", semester: 3, profile: "atrisk", interests: ["music", "singing", "festival", "cultural"] },
];

export const DEMO_ACCOUNTS = [
  { role: "admin", name: "Priya Sharma", email: DEMO_ADMIN_EMAIL },
  ...MANAGERS.map((m) => ({ role: "manager", name: m.name, email: m.email })),
  ...STUDENTS.map((s) => ({ role: "student", name: s.name, email: s.email })),
];

// ---------------------------------------------------------------------------
// Clubs (7 active across distinct categories + 1 inactive)
// ---------------------------------------------------------------------------
const CLUB_DEFS = [
  {
    key: "codecraft",
    name: "CodeCraft Club",
    category: "Technical",
    tags: ["coding", "javascript", "hackathon", "web-development", "ai", "open-source"],
    managerEmail: "kabir.menon@college.edu",
    description:
      "The campus coding collective: weekly problem-solving sessions, hackathon squads, and open-source contribution drives for every skill level.",
  },
  {
    key: "robotics",
    name: "Robotics Society",
    category: "Technical",
    tags: ["robotics", "electronics", "arduino", "automation", "ai"],
    managerEmail: "kabir.menon@college.edu",
    description:
      "Design, build and battle robots. From Arduino starter workshops to the annual Line-Bot and Robo Wars competitions.",
  },
  {
    key: "rhythm",
    name: "Rhythm & Beats",
    category: "Cultural",
    tags: ["dance", "music", "singing", "cultural", "festival"],
    managerEmail: "rhea.iyer@college.edu",
    description:
      "The cultural heartbeat of campus — dance troupes, acoustic nights, flash mobs and headline acts for every college festival.",
  },
  {
    key: "canvas",
    name: "Canvas & Clay",
    category: "Arts",
    tags: ["art", "painting", "design", "craft", "photography"],
    managerEmail: "rhea.iyer@college.edu",
    description:
      "A studio community for painters, potters and designers running workshops, exhibitions and collaborative art projects.",
  },
  {
    key: "sports",
    name: "Campus Sports League",
    category: "Sports",
    tags: ["football", "cricket", "athletics", "fitness", "sports"],
    managerEmail: "arjun.desai@college.edu",
    description:
      "Inter-hostel leagues, evening practice sessions and coaching camps across football, cricket, athletics and fitness.",
  },
  {
    key: "seva",
    name: "Seva Circle",
    category: "Social Service",
    tags: ["volunteering", "community", "teaching", "environment", "social-service"],
    managerEmail: "arjun.desai@college.edu",
    description:
      "Service with a smile — teaching drives, campus clean-ups, tree plantation and charity events run entirely by student volunteers.",
  },
  {
    key: "quill",
    name: "Quill & Ink Society",
    category: "Literary",
    tags: ["writing", "debate", "poetry", "literature", "public-speaking"],
    managerEmail: "meera.nair@college.edu",
    description:
      "Home of the debating floor and the poetry slam — workshops in writing, elocution and critical thought for wordsmiths.",
  },
  {
    key: "heritage",
    name: "Heritage Lens Circle",
    category: "Arts",
    tags: ["photography", "travel", "exhibitions", "art"],
    managerEmail: "meera.nair@college.edu",
    status: "inactive",
    description:
      "Photography walks and photo exhibitions (currently on hiatus pending faculty advisor re-appointment).",
  },
];

// ---------------------------------------------------------------------------
// Events: 13 completed across the last ~6 months (for the monthly chart),
// 6 upcoming over the next ~2 months, 1 cancelled. Days are relative to the
// run date so the seed always produces sane past/future splits.
// `target` = number of registrations to create.
// ---------------------------------------------------------------------------
const EVENT_DEFS = [
  // --- past / completed ---
  { label: "hacksprint", club: "codecraft", daysAgo: 9, title: "HackSprint: 12-Hour Build Challenge", category: "Competition", venue: "Innovation Lab, Block C", capacity: 40, start: "09:00", end: "21:00", description: "Twelve hours, one theme, unlimited caffeine. Teams of four shipped working prototypes and demoed to a panel of industry judges." },
  { label: "folknight", club: "rhythm", daysAgo: 16, title: "Folk Fusion Dance Night", category: "Cultural", venue: "Open Air Theatre", capacity: 0, start: "18:00", end: "21:30", description: "An open evening of folk and contemporary fusion sets, with live dhol and a mass flash-mob rehearsal for the spring fest." },
  { label: "footballfinals", club: "sports", daysAgo: 23, title: "Inter-Hostel Football Finals", category: "Tournament", venue: "Main Ground", capacity: 80, start: "16:00", end: "19:00", description: "The closing match of the inter-hostel football season, followed by the trophy presentation and player-of-the-season awards." },
  { label: "debate", club: "quill", daysAgo: 37, title: "Debate Championship — Round 2", category: "Competition", venue: "Seminar Hall", capacity: 50, start: "10:00", end: "13:00", description: "Parliamentary-style debate rounds with impromptu motions. Top four speakers advance to the grand final next month." },
  { label: "poster", club: "canvas", daysAgo: 44, title: "Poster & Palette Workshop", category: "Workshop", venue: "Art Studio", capacity: 25, start: "14:00", end: "17:00", description: "A hands-on session on composition, colour theory and poster design led by visiting illustrator Anjali Rao." },
  { label: "linebot", club: "robotics", daysAgo: 51, title: "Line-Bot Challenge", category: "Competition", venue: "Maker Space", capacity: 30, start: "11:00", end: "16:00", description: "Build an autonomous line-following bot and race it on the club's modular track. Kits provided, soldering skills optional." },
  { label: "sundayschool", club: "seva", daysAgo: 65, title: "Sunday School Teaching Drive", category: "Volunteering", venue: "Govt. Primary School, Sector 12", capacity: 0, start: "09:30", end: "13:00", description: "Volunteers spent the morning running interactive maths and English sessions for classes 3-5 at the neighbourhood government school." },
  { label: "hacktober", club: "codecraft", daysAgo: 72, title: "Hacktoberfest Kickoff Meetup", category: "Meetup", venue: "Innovation Lab, Block C", capacity: 45, start: "17:00", end: "19:30", description: "Git and open-source basics, good-first-issue hunting, and a live PR sprint against partner repositories." },
  { label: "acoustic", club: "rhythm", daysAgo: 86, title: "Open Mic & Acoustic Evening", category: "Cultural", venue: "Amphitheatre", capacity: 60, start: "18:30", end: "21:00", description: "Students performed original songs, covers and spoken-word pieces under the amphitheatre lights." },
  { label: "cpl", club: "sports", daysAgo: 93, title: "Campus Cricket Premier League", category: "Tournament", venue: "Main Ground", capacity: 60, start: "15:00", end: "20:00", description: "Six teams, twenty-over finals under floodlights, with cheer squads and a live scoreboard for the whole campus." },
  { label: "poetry", club: "quill", daysAgo: 107, title: "Poetry Slam Finals", category: "Competition", venue: "Library Lounge", capacity: 40, start: "17:00", end: "19:30", description: "Three-minute original poems, audience clap-o-meter scoring, and a title defence for last year's slam champion." },
  { label: "cleanup", club: "seva", daysAgo: 121, title: "Campus Clean-Up & Tree Plantation", category: "Volunteering", venue: "Campus Green Belt", capacity: 0, start: "07:30", end: "11:00", description: "Over a hundred volunteers collected waste across the green belt and planted fifty saplings with the horticulture office." },
  { label: "clay", club: "canvas", daysAgo: 143, title: "Clay Modelling Basics", category: "Workshop", venue: "Art Studio", capacity: 25, start: "14:00", end: "17:00", description: "Beginner-friendly wheel-throwing and hand-building session; finished pieces were fired and displayed in the studio gallery." },

  // --- upcoming ---
  { label: "codejam", club: "codecraft", daysAhead: 6, title: "New Year Code Jam", category: "Competition", venue: "Innovation Lab, Block C", capacity: 20, target: 19, start: "10:00", end: "18:00", description: "A one-day algorithmic code jam to ring in the new year — individual contest, scoreboard, and prizes for the top three." },
  { label: "arduino", club: "robotics", daysAhead: 13, title: "Intro to Arduino Bootcamp", category: "Workshop", venue: "Maker Space", capacity: 15, target: 14, start: "09:30", end: "15:30", description: "Six hours from blinking an LED to building a sensor-driven gadget. No prior electronics experience needed; kits provided." },
  { label: "footballleague", club: "sports", daysAhead: 20, title: "Winter Football League Kickoff", category: "Tournament", venue: "Main Ground", capacity: 60, start: "16:00", end: "19:30", description: "The winter semester league opens with a double-header under the lights. Register your hostel team before the deadline." },
  { label: "photowalk", club: "heritage", daysAhead: 27, title: "Sunrise Photography Walk", category: "Cultural", venue: "Lakeside Trail", capacity: 20, target: 6, status: "cancelled", start: "05:30", end: "09:00", description: "Golden-hour photo walk along the lakeside trail. (Cancelled — the club is on hiatus; refunds issued to all registrants.)" },
  { label: "springfest", club: "rhythm", daysAhead: 34, title: "Spring Fest Auditions", category: "Cultural", venue: "Central Plaza", capacity: 100, target: 13, start: "16:00", end: "20:00", description: "Auditions for the spring fest headline acts — dance crews, solo vocalists and band acts. Two minutes to impress the panel." },
  { label: "storytelling", club: "quill", daysAhead: 48, title: "Storytelling & Slam Workshop", category: "Workshop", venue: "Library Lounge", capacity: 35, target: 11, start: "17:00", end: "19:30", description: "Craft a five-minute personal story and perform it at the open mic. Peer feedback circles and a recorded showcase round." },
  { label: "marathon", club: "seva", daysAhead: 62, title: "Marathon for a Cause", category: "Volunteering", venue: "City Streets (start: Main Gate)", capacity: 0, target: 15, start: "06:30", end: "11:00", description: "A 5K charity run whose proceeds fund school supplies for underprivileged students. Walkers welcome, medals for all finishers." },
];

const RATING_COMMENTS = [
  "Really well organised — looking forward to the next one!",
  "Great content, though the venue was a bit cramped.",
  "One of the best events this semester, kudos to the team.",
  "Check-in took too long, but the sessions themselves were solid.",
  "Loved the hands-on format. Would happily attend again.",
  "Good event, but it ran over time and the closing dragged.",
  "Facilitators were knowledgeable and genuinely enthusiastic.",
  "Decent turnout. Needs better sound/AV setup next time.",
  "Super fun and beginner friendly — brought two friends along.",
  "The schedule clash with labs meant a smaller crowd, shame.",
  "Well paced, plenty of Q&A time. Nice work!",
  "Food and volunteers were top notch. Five stars for effort.",
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const daysAgoDate = (days, hour = 17) => {
  const d = new Date(Date.now() - days * DAY_MS);
  d.setHours(hour, 0, 0, 0);
  return d;
};
const daysAheadDate = (days, hour = 17) => {
  const d = new Date(Date.now() + days * DAY_MS);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const pickRating = () => {
  const r = rng();
  if (r < 0.28) return 5;
  if (r < 0.6) return 4;
  if (r < 0.82) return 3;
  if (r < 0.95) return 2;
  return 1;
};

const overlapScore = (interests, tags) => {
  const tagSet = new Set(tags);
  return interests.filter((i) => tagSet.has(i)).length;
};

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------
export async function seed(mongoUri) {
  if (!mongoUri) throw new Error("seed(mongoUri): a MongoDB URI is required");

  let ownsConnection = false;
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(mongoUri);
    ownsConnection = true;
  }

  try {
    // --- Idempotency: skip entirely when demo data already exists ---
    const existing = await User.findOne({ email: DEMO_ADMIN_EMAIL }).select("_id");
    if (existing) {
      console.log(`[seed] ${DEMO_ADMIN_EMAIL} already exists — demo data present, nothing to do.`);
      return { skipped: true };
    }

    const nowMs = Date.now();
    const recentWindowStart = nowMs - RECENT_WINDOW_DAYS * DAY_MS;
    const inactiveCutoff = nowMs - INACTIVE_DAYS * DAY_MS;

    // --- 1. Users (password hashed exactly like the auth flow: bcryptjs genSalt(10)) ---
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, salt);

    const userDefs = [
      { name: "Priya Sharma", email: DEMO_ADMIN_EMAIL, role: "admin", branch: "", interests: [] },
      ...MANAGERS.map((m) => ({ ...m, role: "manager" })),
      ...STUDENTS.map((s) => ({ ...s, role: "student" })),
    ];
    const insertedUsers = await User.insertMany(
      userDefs.map(({ profile, ...u }) => ({ ...u, password: passwordHash, isActive: true }))
    );
    const userByEmail = new Map(insertedUsers.map((u) => [u.email, u]));

    const students = STUDENTS.map((def) => ({
      doc: userByEmail.get(def.email),
      profile: def.profile,
      interests: def.interests,
    }));
    const managersByEmail = new Map(
      MANAGERS.map((m) => [m.email, userByEmail.get(m.email)])
    );

    // --- 2. Clubs ---
    const clubDocs = await Club.insertMany(
      CLUB_DEFS.map((c) => ({
        name: c.name,
        description: c.description,
        category: c.category,
        tags: c.tags,
        status: c.status || "active",
        managerId: managersByEmail.get(c.managerEmail)._id,
      }))
    );
    const clubByKey = new Map(CLUB_DEFS.map((c, i) => [c.key, clubDocs[i]]));
    const activeClubs = clubDocs.filter((c, i) => (CLUB_DEFS[i].status || "active") === "active");

    // --- 3. Memberships (interests overlap club tags so recommendations have signal) ---
    const memberships = [];
    const memberKeys = new Set();
    for (const s of students) {
      const profile = s.profile;
      const want =
        profile === "engaged" ? 2 + rand(3) : // 2-4
        profile === "average" ? 1 + rand(3) : // 1-3
        1 + rand(2); // atrisk: 1-2

      const ranked = activeClubs
        .map((club, idx) => ({ club, idx, score: overlapScore(s.interests, club.tags) + rng() * 1.5 }))
        .sort((a, b) => b.score - a.score);

      let taken = 0;
      for (const { club } of ranked) {
        if (taken >= want) break;
        const key = `${s.doc._id}-${club._id}`;
        if (memberKeys.has(key)) continue;
        memberKeys.add(key);
        memberships.push({
          studentId: s.doc._id,
          clubId: club._id,
          status: "active",
          joinedAt: new Date(nowMs - (30 + rand(360)) * DAY_MS),
        });
        taken += 1;
      }
    }
    await Membership.insertMany(memberships);

    // --- 4. Events ---
    const eventsPlain = EVENT_DEFS.map((def) => {
      const date = def.daysAgo !== undefined ? daysAgoDate(def.daysAgo, 16) : daysAheadDate(def.daysAhead, 16);
      const club = clubByKey.get(def.club);
      return {
        label: def.label,
        title: def.title,
        description: def.description,
        clubId: club._id,
        clubKey: def.club,
        date,
        startTime: def.start,
        endTime: def.end,
        venue: def.venue,
        category: def.category,
        registrationDeadline: new Date(date.getTime() - DAY_MS),
        capacity: def.capacity,
        status: def.status || (def.daysAgo !== undefined ? "completed" : "upcoming"),
        createdBy: club.managerId,
        def,
      };
    });
    const eventDocs = await Event.insertMany(
      eventsPlain.map(({ label, clubKey, def, ...e }) => e)
    );
    // wrapper: plain metadata + inserted doc (with _id)
    const events = eventsPlain.map((p, i) => ({ ...p, doc: eventDocs[i] }));
    const eventByLabel = new Map(events.map((e) => [e.label, e]));
    const pastEvents = events.filter((e) => e.doc.status === "completed");
    const within90Events = events.filter(
      (e) => e.doc.status === "completed" && e.doc.date.getTime() >= recentWindowStart - 3 * 3600 * 1000
    );

    // --- 5. Registrations (+ attendance + feedback for past events) ---
    /** regs: { studentId, eventId, clubId, status, registeredAt, eventDateMs, att?, fb? } */
    const regs = [];
    const regsByStudent = new Map();
    const regKeys = new Set();
    const clubsOfStudent = new Map(); // sid -> Set(clubId)
    for (const m of memberships) {
      const sid = String(m.studentId);
      if (!clubsOfStudent.has(sid)) clubsOfStudent.set(sid, new Set());
      clubsOfStudent.get(sid).add(String(m.clubId));
    }

    const addReg = (student, event, status, opts = {}) => {
      const sid = String(student.doc._id);
      const eid = String(event.doc._id);
      const key = `${sid}|${eid}`;
      if (regKeys.has(key)) return null;
      regKeys.add(key);
      const registeredAt = new Date(event.doc.date.getTime() - (2 + rand(9)) * DAY_MS);
      const reg = {
        studentId: student.doc._id,
        eventId: event.doc._id,
        clubId: event.doc.clubId,
        status,
        registeredAt,
        eventDateMs: event.doc.date.getTime(),
      };
      regs.push(reg);
      if (!regsByStudent.has(sid)) regsByStudent.set(sid, []);
      regsByStudent.get(sid).push(reg);

      // Attendance + feedback only for completed events with active registration.
      if (event.doc.status === "completed" && status !== "cancelled") {
        const presentRate =
          student.profile === "engaged" ? 0.85 : student.profile === "average" ? 0.75 : 0.25;
        const present = opts.forcePresent != null ? opts.forcePresent : chance(presentRate);
        reg.att = {
          status: present ? "present" : "absent",
          markedAt: new Date(event.doc.date.getTime() + 3 * 3600 * 1000),
          markedBy: event.doc.createdBy,
        };
        reg.status = present ? "attended" : "absent";
        if (present && opts.noFeedback !== true) {
          const fbRate = student.profile === "engaged" ? 0.75 : student.profile === "average" ? 0.5 : 0;
          if (chance(fbRate)) {
            reg.fb = { rating: pickRating(), comment: pick(RATING_COMMENTS) };
          }
        }
      }
      return reg;
    };

    const eligibleFor = (event) => {
      const within30 = event.doc.date.getTime() >= inactiveCutoff - 3 * 3600 * 1000;
      return students.filter((s) => {
        if (s.profile === "atrisk" && within30) return false; // keep at-risk attendance stale
        return true;
      });
    };

    const registerForEvent = (event, target) => {
      const candidates = eligibleFor(event)
        .filter((s) => !regKeys.has(`${s.doc._id}|${event.doc._id}`))
        .map((s) => {
          const isMember = clubsOfStudent.get(String(s.doc._id))?.has(String(event.doc.clubId));
          let score = (isMember ? 10 : 0) + rng() * 7;
          if (s.profile === "atrisk") score -= 2; // they drift in less often
          if (s.profile === "engaged") score += 1.5;
          return { s, score };
        })
        .sort((a, b) => b.score - a.score);

      const count = Math.min(Number(target), candidates.length);
      for (let i = 0; i < count; i++) {
        addReg(candidates[i].s, event, "registered");
      }
    };

    // Fill every event with registrations (capacity-aware).
    for (const event of events) {
      const { def } = event;
      if (event.doc.status === "cancelled") {
        registerForEvent(event, def.target || 6);
        continue;
      }
      if (def.label === "folknight") {
        // Flagship recent event: every non-at-risk student registers so the
        // at-risk inactivity check has a clean counter-example population.
        registerForEvent(event, Number.POSITIVE_INFINITY);
        continue;
      }
      if (typeof def.target === "number") {
        registerForEvent(event, def.target);
      } else if (event.doc.status === "completed") {
        registerForEvent(event, 11 + rand(5)); // 11-15
      } else {
        registerForEvent(event, 7 + rand(7)); // 7-13
      }
    }

    // A couple of cancelled registrations on live events (status variety).
    for (const label of ["storytelling", "springfest"]) {
      const event = eventByLabel.get(label);
      const pool = students.filter(
        (st) => st.profile !== "atrisk" && !regKeys.has(`${st.doc._id}|${event.doc._id}`)
      );
      if (pool.length > 0) addReg(pick(pool), event, "cancelled");
    }

    // ---- ensure at-risk students have >=2 stale registrations ----
    for (const s of students.filter((st) => st.profile === "atrisk")) {
      const sid = String(s.doc._id);
      const own = regsByStudent.get(sid) || [];
      const stale = own.filter((r) => r.eventDateMs < inactiveCutoff);
      if (stale.length >= 2) continue;
      const hostable = pastEvents.filter(
        (e) =>
          e.doc.date.getTime() < inactiveCutoff &&
          !regKeys.has(`${sid}|${e.doc._id}`) &&
          (e.doc.capacity === 0 || regs.filter((r) => String(r.eventId) === String(e.doc._id)).length < e.doc.capacity - 1)
      );
      for (const e of hostable) {
        if ((regsByStudent.get(sid) || []).filter((r) => r.eventDateMs < inactiveCutoff).length >= 3) break;
        addReg(s, e, "registered");
      }
    }

    // ---- guarantees for non-at-risk students ----
    for (const s of students.filter((st) => st.profile !== "atrisk")) {
      const sid = String(s.doc._id);

      // (a) at least one registration within the last 30 days
      const hasFreshReg = (regsByStudent.get(sid) || []).some(
        (r) => r.eventDateMs >= inactiveCutoff && r.status !== "cancelled"
      );
      if (!hasFreshReg) addReg(s, eventByLabel.get("folknight"), "registered", { forcePresent: true });

      // (b) at least one PRESENT attendance within the last 30 days
      const freshPresent = (regsByStudent.get(sid) || []).some(
        (r) => r.eventDateMs >= inactiveCutoff && r.att?.status === "present"
      );
      if (!freshPresent) {
        const fresh = (regsByStudent.get(sid) || []).filter(
          (r) => r.eventDateMs >= inactiveCutoff && r.att
        );
        if (fresh.length > 0) {
          fresh[0].att.status = "present";
          fresh[0].status = "attended";
        } else {
          addReg(s, eventByLabel.get("folknight"), "registered", { forcePresent: true });
        }
      }

      // (c) at least two registrations + two presents inside the 90-day window
      let recentRegs = (regsByStudent.get(sid) || []).filter(
        (r) => r.eventDateMs >= recentWindowStart && r.status !== "cancelled"
      );
      if (recentRegs.length < 2) {
        for (const e of within90Events) {
          if (recentRegs.length >= 2) break;
          const r = addReg(s, e, "registered");
          if (r) recentRegs.push(r);
        }
      }
      let recentPresents = recentRegs.filter((r) => r.att?.status === "present").length;
      for (const r of recentRegs) {
        if (recentPresents >= 2) break;
        if (r.att && r.att.status !== "present") {
          r.att.status = "present";
          r.status = "attended";
          recentPresents += 1;
        }
      }
    }

    // ---- engagement repair: every non-at-risk student scores >= 52 ----
    const metricsFor = (sid) => {
      let eligibleEvents = 0;
      let attendedEvents = 0;
      let recentAttendedEvents = 0;
      let feedbackCount = 0;
      for (const r of regsByStudent.get(sid) || []) {
        if (r.status === "cancelled") continue;
        if (r.eventDateMs > nowMs) continue; // upcoming events are not eligible yet
        eligibleEvents += 1;
        if (r.fb) feedbackCount += 1;
        if (r.att?.status === "present") {
          attendedEvents += 1;
          if (r.att.markedAt.getTime() >= recentWindowStart) recentAttendedEvents += 1;
        }
      }
      return { attendedEvents, eligibleEvents, recentAttendedEvents, feedbackCount };
    };
    const scoreFor = (sid) => computeEngagementScore(metricsFor(sid)).score;

    for (const s of students.filter((st) => st.profile !== "atrisk")) {
      const sid = String(s.doc._id);
      let guard = 0;
      while (scoreFor(sid) < 52 && guard++ < 40) {
        const own = regsByStudent.get(sid) || [];
        // 1) flip a recent absent -> present (helps attendance + participation)
        const recentAbsent = own.find((r) => r.att?.status === "absent" && r.eventDateMs >= recentWindowStart);
        const anyAbsent = own.find((r) => r.att?.status === "absent");
        const flip = recentAbsent || anyAbsent;
        if (flip) {
          flip.att.status = "present";
          flip.status = "attended";
          continue;
        }
        // 2) add feedback on an attended event without any
        const withoutFb = own.find((r) => r.att?.status === "present" && !r.fb);
        if (withoutFb) {
          withoutFb.fb = { rating: pickRating(), comment: pick(RATING_COMMENTS) };
          continue;
        }
        break; // nothing left to improve
      }
    }

    // ---- at-risk repair: score stays below 45 and no attendance in 30 days ----
    for (const s of students.filter((st) => st.profile === "atrisk")) {
      const sid = String(s.doc._id);
      let guard = 0;
      while (scoreFor(sid) >= 45 && guard++ < 40) {
        const own = regsByStudent.get(sid) || [];
        const present = own.find((r) => r.att?.status === "present");
        if (present) {
          present.att.status = "absent";
          present.status = "absent";
          continue;
        }
        const withFb = own.find((r) => r.fb);
        if (withFb) {
          delete withFb.fb;
          continue;
        }
        break;
      }
      // Belt & braces: no attendance marks inside the inactivity window.
      for (const r of regsByStudent.get(sid) || []) {
        if (r.att && r.att.markedAt.getTime() >= inactiveCutoff) {
          r.att.markedAt = new Date(inactiveCutoff - 10 * DAY_MS);
        }
      }
    }

    // --- 6. Insert the derived rows ---
    await Registration.insertMany(
      regs.map(({ att, fb, clubId, eventDateMs, ...r }) => r)
    );
    await Attendance.insertMany(
      regs
        .filter((r) => r.att)
        .map((r) => ({
          studentId: r.studentId,
          eventId: r.eventId,
          clubId: r.clubId,
          status: r.att.status,
          markedBy: r.att.markedBy,
          markedAt: r.att.markedAt,
        }))
    );
    const fbRows = regs.filter((r) => r.fb);
    await Feedback.insertMany(
      fbRows.map((r) => ({
        studentId: r.studentId,
        eventId: r.eventId,
        rating: r.fb.rating,
        comment: r.fb.comment,
      }))
    );

    // --- 7. Summary ---
    const scores = students.map((s) => scoreFor(String(s.doc._id)));
    const avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const flagged = scores.filter((v) => v < 50).length;
    const presentCount = regs.filter((r) => r.att?.status === "present").length;
    const absentCount = regs.filter((r) => r.att?.status === "absent").length;
    const avgRating =
      fbRows.length > 0
        ? (fbRows.reduce((a, r) => a + r.fb.rating, 0) / fbRows.length).toFixed(1)
        : "n/a";

    const summary = {
      users: insertedUsers.length,
      clubs: clubDocs.length,
      memberships: memberships.length,
      events: events.length,
      registrations: regs.filter((r) => r.status !== "cancelled").length,
      cancelledRegistrations: regs.filter((r) => r.status === "cancelled").length,
      attendance: { present: presentCount, absent: absentCount },
      feedback: fbRows.length,
      averageRating: avgRating,
      averageEngagementScore: avgScore,
      atRiskByScore: flagged,
    };

    console.log("[seed] Demo data created:");
    console.log(
      [
        `  users:        ${summary.users} (1 admin, ${MANAGERS.length} managers, ${STUDENTS.length} students)`,
        `  clubs:        ${summary.clubs} (${activeClubs.length} active, ${CLUB_DEFS.length - activeClubs.length} inactive)`,
        `  memberships:  ${summary.memberships}`,
        `  events:       ${summary.events} (13 completed, 6 upcoming, 1 cancelled)`,
        `  registrations:${summary.registrations} active + ${summary.cancelledRegistrations} cancelled`,
        `  attendance:   ${summary.attendance.present} present / ${summary.attendance.absent} absent`,
        `  feedback:     ${summary.feedback} entries, avg rating ${summary.averageRating}`,
        `  engagement:   avg score ${summary.averageEngagementScore}, ${summary.atRiskByScore} student(s) below 50`,
      ].join("\n")
    );

    return summary;
  } finally {
    if (ownsConnection) await mongoose.disconnect();
  }
}

// ---------------------------------------------------------------------------
// CLI entry: MONGO_URI=... node scripts/seed.js
// ---------------------------------------------------------------------------
const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("ERROR: MONGO_URI is required (e.g. MONGO_URI=mongodb://127.0.0.1:27017/club-demo node scripts/seed.js)");
    process.exit(1);
  }
  seed(uri)
    .then((result) => {
      if (result.skipped) console.log("[seed] Done (already seeded).");
      else console.log("[seed] Done.");
    })
    .catch((err) => {
      console.error("[seed] Failed:", err);
      process.exit(1);
    });
}
