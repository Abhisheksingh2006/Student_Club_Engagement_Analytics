import Membership from "../models/Membership.js";
import Club from "../models/Club.js";
import Event from "../models/Event.js";
import Registration from "../models/Registration.js";

/**
 * Hybrid recommendation weighting: Rank = λ * Content + (1 - λ) * Collaborative
 * (PRD Module 8). Configurable via RECOMMENDATION_LAMBDA, default 0.7.
 */
export const HYBRID_LAMBDA =
  Number(process.env.RECOMMENDATION_LAMBDA) || 0.7;

const round2 = (n) => Math.round(n * 100) / 100;

const normalizeSet = (terms) =>
  new Set(
    (Array.isArray(terms) ? terms : [])
      .map((t) => String(t).trim().toLowerCase())
      .filter(Boolean)
  );

/** Cosine similarity between two term sets treated as binary vectors. */
export const cosineSimilarity = (setA, setB) => {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const t of setA) if (setB.has(t)) intersection += 1;
  return intersection / Math.sqrt(setA.size * setB.size);
};

/** Jaccard similarity between two membership sets. */
export const jaccardSimilarity = (setA, setB) => {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const t of setA) if (setB.has(t)) intersection += 1;
  const union = setA.size + setB.size - intersection;
  return union > 0 ? intersection / union : 0;
};

/** Build membership structures from all active memberships (one query). */
const buildMembershipGraph = async () => {
  const memberships = await Membership.find({ status: "active" }).select(
    "studentId clubId"
  );
  const clubMembers = new Map(); // clubId -> Set(studentId)
  const studentClubs = new Map(); // studentId -> Set(clubId)
  for (const m of memberships) {
    const sid = String(m.studentId);
    const cid = String(m.clubId);
    if (!clubMembers.has(cid)) clubMembers.set(cid, new Set());
    clubMembers.get(cid).add(sid);
    if (!studentClubs.has(sid)) studentClubs.set(sid, new Set());
    studentClubs.get(sid).add(cid);
  }
  return { clubMembers, studentClubs };
};

/**
 * Recommend clubs for a student.
 * - Content score: cosine similarity between student interests and club tags.
 * - Collaborative score: average Jaccard similarity between the student's
 *   memberships and those of the club's current members.
 * - Hybrid score: λ*content + (1-λ)*collaborative.
 * Rules: never recommend clubs already joined or inactive clubs; cold-start
 * (no memberships/interests) falls back to club popularity.
 */
export const recommendClubs = async (student, limit = 6) => {
  const interests = normalizeSet(student.interests);
  const { clubMembers, studentClubs } = await buildMembershipGraph();
  const myClubs = studentClubs.get(String(student._id)) || new Set();

  const clubs = await Club.find({ status: "active" }).populate(
    "managerId",
    "name"
  );

  const rows = [];
  for (const club of clubs) {
    const clubId = String(club._id);
    if (myClubs.has(clubId)) continue; // rule: no already-joined clubs

    const tags = normalizeSet(club.tags);
    const content = cosineSimilarity(interests, tags);

    // Collaborative: similarity to the club's other members.
    const members = clubMembers.get(clubId) || new Set();
    let collaborative = 0;
    if (members.size > 0 && myClubs.size > 0) {
      let sum = 0;
      let compared = 0;
      for (const memberId of members) {
        if (memberId === String(student._id)) continue;
        sum += jaccardSimilarity(myClubs, studentClubs.get(memberId) || new Set());
        compared += 1;
      }
      collaborative = compared > 0 ? sum / compared : 0;
    }

    const hybrid = HYBRID_LAMBDA * content + (1 - HYBRID_LAMBDA) * collaborative;
    const overlap = [...interests].filter((t) => tags.has(t));

    let reason;
    if (overlap.length > 0) {
      reason = `Matches your interests: ${overlap.slice(0, 3).join(", ")}`;
    } else if (collaborative > 0.05) {
      reason = "Popular with students who share your club memberships";
    } else {
      reason = "Popular club on campus";
    }

    rows.push({
      club,
      contentScore: round2(content),
      collaborativeScore: round2(collaborative),
      recommendationScore: round2(hybrid),
      reason,
      popularity: members.size,
    });
  }

  rows.sort(
    (a, b) =>
      b.recommendationScore - a.recommendationScore ||
      b.popularity - a.popularity
  );
  return rows.slice(0, limit);
};

/**
 * Recommend upcoming events the student has not registered for.
 * Score = λ * content(club tags vs interests) + (1-λ) * popularity (normalized).
 */
export const recommendEvents = async (student, limit = 5) => {
  const interests = normalizeSet(student.interests);

  const [registrations, clubs, events] = await Promise.all([
    Registration.find({ studentId: student._id, status: { $ne: "cancelled" } }).select("eventId"),
    Club.find({ status: "active" }).select("name tags category"),
    Event.find({ date: { $gte: new Date() }, status: "upcoming" }).select(
      "title date venue clubId capacity category"
    ),
  ]);

  const registeredSet = new Set(registrations.map((r) => String(r.eventId)));
  const clubById = new Map(clubs.map((c) => [String(c._id), c]));

  const upcoming = events.filter((e) => !registeredSet.has(String(e._id)));
  if (upcoming.length === 0) return [];

  // Popularity = registration count per event (one aggregation).
  const counts = await Registration.aggregate([
    { $match: { eventId: { $in: upcoming.map((e) => e._id) }, status: { $ne: "cancelled" } } },
    { $group: { _id: "$eventId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  const maxCount = Math.max(1, ...counts.map((c) => c.count));

  const rows = [];
  for (const event of upcoming) {
    const club = clubById.get(String(event.clubId));
    const tags = normalizeSet(club?.tags);
    const content = cosineSimilarity(interests, tags);
    const registeredCount = countMap.get(String(event._id)) || 0;
    const popularity = registeredCount / maxCount;

    const hybrid = HYBRID_LAMBDA * content + (1 - HYBRID_LAMBDA) * popularity;
    const overlap = [...interests].filter((t) => tags.has(t));

    let reason;
    if (overlap.length > 0) {
      reason = `From a club matching your interests: ${overlap.slice(0, 3).join(", ")}`;
    } else if (registeredCount > 0) {
      reason = `Popular event — ${registeredCount} student(s) registered`;
    } else {
      reason = "Upcoming event you may like";
    }

    rows.push({
      event,
      clubName: club?.name || "",
      registeredCount,
      contentScore: round2(content),
      popularityScore: round2(popularity),
      recommendationScore: round2(hybrid),
      reason,
    });
  }

  rows.sort((a, b) => b.recommendationScore - a.recommendationScore);
  return rows.slice(0, limit);
};
