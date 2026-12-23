import Registration from "../models/Registration.js";
import Attendance from "../models/Attendance.js";
import Feedback from "../models/Feedback.js";

/**
 * Engagement score weights (PRD Module 7).
 * Score = (0.5 * Attendance Rate) + (0.3 * Participation Frequency) + (0.2 * Feedback Activity)
 * All input metrics are normalized between 0 and 100.
 */
export const WEIGHTS = {
  attendance: Number(process.env.ENGAGEMENT_ATTENDANCE_WEIGHT) || 0.5,
  participation: Number(process.env.ENGAGEMENT_PARTICIPATION_WEIGHT) || 0.3,
  feedback: Number(process.env.ENGAGEMENT_FEEDBACK_WEIGHT) || 0.2,
};

// Configurable activity benchmark: this many events in the recent window => 100%.
export const PARTICIPATION_BENCHMARK =
  Number(process.env.ENGAGEMENT_PARTICIPATION_BENCHMARK) || 10;
export const RECENT_WINDOW_DAYS = 90;

const round1 = (n) => Math.round(n * 10) / 10;

/**
 * Compute the engagement score from raw metrics.
 * - Attendance Rate  = attended / eligible registered events * 100
 * - Participation Frequency = recent attended events normalized to the benchmark
 * - Feedback Activity = feedback count / eligible registered events * 100
 */
export const computeEngagementScore = ({
  attendedEvents = 0,
  eligibleEvents = 0,
  recentAttendedEvents = 0,
  feedbackCount = 0,
} = {}) => {
  const attendanceRate = eligibleEvents > 0 ? (attendedEvents / eligibleEvents) * 100 : 0;
  const participationFrequency =
    Math.min(recentAttendedEvents / PARTICIPATION_BENCHMARK, 1) * 100;
  const feedbackActivity =
    eligibleEvents > 0 ? Math.min(feedbackCount / eligibleEvents, 1) * 100 : 0;

  const score =
    attendanceRate * WEIGHTS.attendance +
    participationFrequency * WEIGHTS.participation +
    feedbackActivity * WEIGHTS.feedback;

  return {
    score: Math.round(score),
    attendanceRate: round1(attendanceRate),
    participationFrequency: round1(participationFrequency),
    feedbackActivity: round1(feedbackActivity),
    breakdown: {
      attendedEvents,
      eligibleEvents,
      recentAttendedEvents,
      feedbackCount,
    },
    weights: WEIGHTS,
  };
};

/**
 * Batch-compute engagement for many students with 3 queries total (no N+1).
 * Returns a Map of studentId(String) -> engagement result.
 */
export const computeEngagementForStudents = async (studentIds) => {
  const ids = studentIds.map((id) => String(id));
  const now = new Date();
  const windowStart = new Date(now.getTime() - RECENT_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const [registrations, attendances, feedbacks] = await Promise.all([
    Registration.find({ studentId: { $in: ids }, status: { $ne: "cancelled" } })
      .populate("eventId", "date status"),
    Attendance.find({ studentId: { $in: ids } }),
    Feedback.find({ studentId: { $in: ids } }),
  ]);

  const byStudent = new Map();
  const ensure = (id) => {
    const key = String(id);
    if (!byStudent.has(key)) {
      byStudent.set(key, {
        attendedEvents: 0,
        eligibleEvents: 0,
        recentAttendedEvents: 0,
        feedbackCount: 0,
      });
    }
    return byStudent.get(key);
  };

  // Ensure every requested student has an entry (cold start => zeros).
  for (const id of ids) ensure(id);

  for (const reg of registrations) {
    // Eligible = registration still active and the event has already happened.
    if (reg.eventId && new Date(reg.eventId.date) <= now) {
      ensure(reg.studentId).eligibleEvents += 1;
    }
  }

  for (const att of attendances) {
    if (att.status !== "present") continue;
    const entry = ensure(att.studentId);
    entry.attendedEvents += 1;
    if (new Date(att.markedAt) >= windowStart) {
      entry.recentAttendedEvents += 1;
    }
  }

  for (const fb of feedbacks) {
    ensure(fb.studentId).feedbackCount += 1;
  }

  const result = new Map();
  for (const [id, metrics] of byStudent.entries()) {
    result.set(id, computeEngagementScore(metrics));
  }
  return result;
};
