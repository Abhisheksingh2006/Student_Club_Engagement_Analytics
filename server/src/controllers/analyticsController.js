import User from "../models/User.js";
import Club from "../models/Club.js";
import Membership from "../models/Membership.js";
import Event from "../models/Event.js";
import Registration from "../models/Registration.js";
import Attendance from "../models/Attendance.js";
import Feedback from "../models/Feedback.js";
import { computeEngagementForStudents } from "../utils/engagementScore.js";

const MONTH_WINDOW = 6;

/** Returns scoped club ids for managers, or null meaning "all clubs" (admin). */
const getScopedClubIds = async (user) => {
  if (user.role !== "manager") return null;
  const clubs = await Club.find({ managerId: user._id }).select("_id");
  return clubs.map((c) => c._id);
};

const lastNMonths = (n) => {
  const months = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return months;
};

const monthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

export const getOverview = async (req, res, next) => {
  try {
    const clubIds = await getScopedClubIds(req.user);
    const clubMatch = clubIds ? { clubId: { $in: clubIds } } : {};
    const scopeFilter = clubIds ? { _id: { $in: clubIds } } : {};

    const events = await Event.find(clubMatch).select("_id clubId date title status");
    const eventIds = events.map((e) => e._id);
    const eventClubMap = new Map(events.map((e) => [String(e._id), String(e.clubId)]));

    const [
      totalStudents,
      totalClubs,
      totalEvents,
      totalMemberships,
      activeMemberships,
      activeStudentIds,
      attendanceAgg,
      memberAgg,
      registrations,
      feedbacks,
    ] = await Promise.all([
      User.countDocuments({ role: "student" }),
      Club.countDocuments(scopeFilter),
      Event.countDocuments(clubMatch),
      Membership.countDocuments(clubMatch),
      Membership.countDocuments({ ...clubMatch, status: "active" }),
      Membership.distinct("studentId", { ...clubMatch, status: "active" }),
      Attendance.aggregate([
        ...(clubIds ? [{ $match: { clubId: { $in: clubIds } } }] : []),
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Membership.aggregate([
        { $match: { ...(clubIds ? { clubId: { $in: clubIds } } : {}), status: "active" } },
        { $group: { _id: "$clubId", count: { $sum: 1 } } },
      ]),
      Registration.find(eventIds.length ? { eventId: { $in: eventIds }, status: { $ne: "cancelled" } } : { _id: null })
        .select("eventId registeredAt"),
      Feedback.find({ eventId: eventIds.length ? { $in: eventIds } : { $in: [] } }).select("eventId rating"),
    ]);

    // Attendance percentage across the scope.
    const present = attendanceAgg.find((a) => a._id === "present")?.count || 0;
    const marked = attendanceAgg.reduce((sum, a) => sum + a.count, 0);
    const attendancePercentage = marked > 0 ? Math.round((present / marked) * 100) : 0;

    // Average engagement score across students in scope.
    const studentsInScope = clubIds
      ? await User.distinct("_id", { role: "student", _id: { $in: activeStudentIds } })
      : await User.distinct("_id", { role: "student" });
    const engagementMap = await computeEngagementForStudents(studentsInScope);
    const scores = [...engagementMap.values()].map((e) => e.score);
    const averageEngagementScore =
      scores.length > 0
        ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length)
        : 0;

    // Club-wise participation.
    const clubs = await Club.find(scopeFilter).select("name");
    const eventCountByClub = new Map();
    for (const e of events) {
      const key = String(e.clubId);
      eventCountByClub.set(key, (eventCountByClub.get(key) || 0) + 1);
    }
    const regCountByClub = new Map();
    for (const r of registrations) {
      const clubId = eventClubMap.get(String(r.eventId));
      if (clubId) regCountByClub.set(clubId, (regCountByClub.get(clubId) || 0) + 1);
    }
    const memberMap = new Map(memberAgg.map((m) => [String(m._id), m.count]));
    const clubWiseParticipation = clubs.map((c) => ({
      clubId: c._id,
      name: c.name,
      members: memberMap.get(String(c._id)) || 0,
      events: eventCountByClub.get(String(c._id)) || 0,
      registrations: regCountByClub.get(String(c._id)) || 0,
    }));

    // Monthly event participation (last N months): events by date + registrations by signup month.
    const monthKeys = lastNMonths(MONTH_WINDOW);
    const monthly = new Map(monthKeys.map((k) => [k, { month: k, events: 0, registrations: 0 }]));
    for (const e of events) {
      const key = monthKey(new Date(e.date));
      if (monthly.has(key)) monthly.get(key).events += 1;
    }
    for (const r of registrations) {
      const key = monthKey(new Date(r.registeredAt));
      if (monthly.has(key)) monthly.get(key).registrations += 1;
    }

    // Event popularity: top events by registrations.
    const regCountByEvent = new Map();
    for (const r of registrations) {
      const key = String(r.eventId);
      regCountByEvent.set(key, (regCountByEvent.get(key) || 0) + 1);
    }
    const eventById = new Map(events.map((e) => [String(e._id), e]));
    const clubNameById = new Map(clubs.map((c) => [String(c._id), c.name]));
    const eventPopularity = [...regCountByEvent.entries()]
      .map(([eventId, count]) => {
        const evt = eventById.get(eventId);
        return {
          eventId,
          title: evt?.title || "Unknown",
          date: evt?.date || null,
          clubName: clubNameById.get(String(evt?.clubId)) || "",
          registrations: count,
        };
      })
      .sort((a, b) => b.registrations - a.registrations)
      .slice(0, 5);

    const totalFeedback = feedbacks.length;
    const avgRating =
      totalFeedback > 0
        ? Math.round((feedbacks.reduce((s, f) => s + f.rating, 0) / totalFeedback) * 10) / 10
        : 0;

    return res.status(200).json({
      totals: {
        totalStudents,
        totalClubs,
        totalEvents,
        totalMemberships,
        activeStudents: activeStudentIds.length,
        averageEngagementScore,
        attendancePercentage,
        averageEventRating: avgRating,
      },
      clubWiseParticipation,
      monthlyEventParticipation: [...monthly.values()],
      eventPopularity,
    });
  } catch (error) {
    next(error);
  }
};

export const getClubAnalytics = async (req, res, next) => {
  try {
    const clubIds = await getScopedClubIds(req.user);
    const clubs = await Club.find(clubIds ? { _id: { $in: clubIds } } : {}).select(
      "name category status managerId"
    );

    const clubObjectIdStrings = clubs.map((c) => String(c._id));
    const events = await Event.find({ clubId: { $in: clubObjectIdStrings } }).select(
      "_id clubId date status title"
    );
    const eventIds = events.map((e) => e._id);
    const eventClubMap = new Map(events.map((e) => [String(e._id), String(e.clubId)]));

    const [memberAgg, regAgg, attendanceAgg, feedbacks] = await Promise.all([
      Membership.aggregate([
        { $match: { clubId: { $in: clubObjectIdStrings }, status: "active" } },
        { $group: { _id: "$clubId", count: { $sum: 1 } } },
      ]),
      Registration.aggregate([
        { $match: { eventId: { $in: eventIds }, status: { $ne: "cancelled" } } },
        { $group: { _id: "$eventId", count: { $sum: 1 } } },
      ]),
      Attendance.aggregate([
        { $match: { clubId: { $in: clubObjectIdStrings } } },
        { $group: { _id: { clubId: "$clubId", status: "$status" }, count: { $sum: 1 } } },
      ]),
      Feedback.find({ eventId: { $in: eventIds } }).select("eventId rating"),
    ]);

    const memberMap = new Map(memberAgg.map((m) => [String(m._id), m.count]));
    const regMap = new Map(regAgg.map((r) => [String(r._id), r.count]));

    const attByClub = new Map();
    for (const row of attendanceAgg) {
      const clubId = String(row._id.clubId);
      if (!attByClub.has(clubId)) attByClub.set(clubId, { present: 0, marked: 0 });
      const entry = attByClub.get(clubId);
      entry.marked += row.count;
      if (row._id.status === "present") entry.present += row.count;
    }

    const ratingsByClub = new Map();
    for (const fb of feedbacks) {
      const clubId = eventClubMap.get(String(fb.eventId));
      if (!clubId) continue;
      if (!ratingsByClub.has(clubId)) ratingsByClub.set(clubId, []);
      ratingsByClub.get(clubId).push(fb.rating);
    }

    const now = new Date();
    const rows = clubs.map((c) => {
      const key = String(c._id);
      const clubEvents = events.filter((e) => String(e.clubId) === key);
      const registrations = clubEvents.reduce(
        (sum, e) => sum + (regMap.get(String(e._id)) || 0),
        0
      );
      const att = attByClub.get(key) || { present: 0, marked: 0 };
      const ratings = ratingsByClub.get(key) || [];
      const avgRating =
        ratings.length > 0
          ? Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) / 10
          : 0;

      return {
        clubId: c._id,
        name: c.name,
        category: c.category,
        status: c.status,
        members: memberMap.get(key) || 0,
        totalEvents: clubEvents.length,
        upcomingEvents: clubEvents.filter((e) => new Date(e.date) >= now).length,
        registrations,
        attendancePercentage:
          att.marked > 0 ? Math.round((att.present / att.marked) * 100) : 0,
        averageRating: avgRating,
        feedbackCount: ratings.length,
      };
    });

    return res.status(200).json({ clubs: rows });
  } catch (error) {
    next(error);
  }
};

export const getStudentAnalytics = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const clubIds = await getScopedClubIds(req.user);

    const filter = { role: "student" };
    if (search) {
      const q = String(search).trim();
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { email: { $regex: q, $options: "i" } },
      ];
    }

    let allowedStudentIds = null;
    if (clubIds) {
      allowedStudentIds = await Membership.distinct("studentId", {
        clubId: { $in: clubIds },
        status: "active",
      });
      filter._id = { $in: allowedStudentIds };
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const [students, total] = await Promise.all([
      User.find(filter)
        .select("name email branch semester interests isActive")
        .sort({ name: 1 })
        .skip(skip)
        .limit(limitNum),
      User.countDocuments(filter),
    ]);

    const ids = students.map((s) => s._id);
    const [engagementMap, attendanceAgg, membershipAgg] = await Promise.all([
      computeEngagementForStudents(ids),
      Attendance.aggregate([
        { $match: { studentId: { $in: ids } } },
        {
          $group: {
            _id: { studentId: "$studentId", status: "$status" },
            count: { $sum: 1 },
          },
        },
      ]),
      Membership.aggregate([
        { $match: { studentId: { $in: ids }, status: "active" } },
        { $group: { _id: "$studentId", count: { $sum: 1 } } },
      ]),
    ]);

    const attByStudent = new Map();
    for (const row of attendanceAgg) {
      const key = String(row._id.studentId);
      if (!attByStudent.has(key)) attByStudent.set(key, { present: 0, marked: 0 });
      const entry = attByStudent.get(key);
      entry.marked += row.count;
      if (row._id.status === "present") entry.present += row.count;
    }
    const memberMap = new Map(membershipAgg.map((m) => [String(m._id), m.count]));

    const rows = students.map((s) => {
      const key = String(s._id);
      const att = attByStudent.get(key) || { present: 0, marked: 0 };
      const engagement = engagementMap.get(key);
      return {
        _id: s._id,
        name: s.name,
        email: s.email,
        branch: s.branch,
        semester: s.semester,
        isActive: s.isActive,
        clubsJoined: memberMap.get(key) || 0,
        attendancePercentage:
          att.marked > 0 ? Math.round((att.present / att.marked) * 100) : 0,
        engagementScore: engagement ? engagement.score : 0,
        engagement: engagement || null,
      };
    });

    return res.status(200).json({
      students: rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * At-risk student identification (PRD Module 9).
 * A student is flagged when:
 *  - engagement score is below AT_RISK_ENGAGEMENT_THRESHOLD (default 50), OR
 *  - no event attendance has been recorded in the last AT_RISK_INACTIVE_DAYS (default 30) days.
 * Managers only see students who are members of their clubs.
 */
export const getAtRiskStudents = async (req, res, next) => {
  try {
    const threshold = Number(process.env.AT_RISK_ENGAGEMENT_THRESHOLD) || 50;
    const inactiveDays = Number(process.env.AT_RISK_INACTIVE_DAYS) || 30;
    const cutoff = new Date(Date.now() - inactiveDays * 24 * 60 * 60 * 1000);

    const clubIds = await getScopedClubIds(req.user);
    const filter = { role: "student" };
    if (clubIds) {
      const memberIds = await Membership.distinct("studentId", {
        clubId: { $in: clubIds },
        status: "active",
      });
      filter._id = { $in: memberIds };
    }

    const students = await User.find(filter).select(
      "name email branch semester isActive"
    );
    const ids = students.map((s) => s._id);

    const [engagementMap, lastAttAgg, memberAgg] = await Promise.all([
      computeEngagementForStudents(ids),
      Attendance.aggregate([
        { $match: { studentId: { $in: ids } } },
        { $group: { _id: "$studentId", last: { $max: "$markedAt" } } },
      ]),
      Membership.aggregate([
        { $match: { studentId: { $in: ids }, status: "active" } },
        { $group: { _id: "$studentId", count: { $sum: 1 } } },
      ]),
    ]);

    const lastMap = new Map(lastAttAgg.map((a) => [String(a._id), a.last]));
    const memberMap = new Map(memberAgg.map((m) => [String(m._id), m.count]));

    const atRisk = [];
    for (const s of students) {
      const key = String(s._id);
      const engagement = engagementMap.get(key) || { score: 0 };
      const lastAttendanceAt = lastMap.get(key) || null;
      const clubsJoined = memberMap.get(key) || 0;

      const reasons = [];
      if (engagement.score < threshold) {
        reasons.push(`Engagement score ${engagement.score} is below threshold ${threshold}`);
      }
      if (!lastAttendanceAt || new Date(lastAttendanceAt) < cutoff) {
        reasons.push(`No event attendance in the last ${inactiveDays} days`);
      }

      if (reasons.length > 0) {
        atRisk.push({
          studentId: s._id,
          name: s.name,
          email: s.email,
          branch: s.branch,
          semester: s.semester,
          engagementScore: engagement.score,
          engagement,
          lastAttendanceAt,
          clubsJoined,
          reasons,
        });
      }
    }

    atRisk.sort((a, b) => a.engagementScore - b.engagementScore);

    return res.status(200).json({
      atRisk,
      summary: {
        total: atRisk.length,
        studentsEvaluated: students.length,
        threshold,
        inactiveDays,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getEngagement = async (req, res, next) => {
  try {
    const user = req.user;

    // Students always get their own score.
    if (user.role === "student") {
      const map = await computeEngagementForStudents([user._id]);
      const engagement = map.get(String(user._id));
      return res.status(200).json({ studentId: user._id, ...engagement });
    }

    const { studentId, page = 1, limit = 20 } = req.query;

    // Single student lookup (managers are limited to students in their clubs).
    if (studentId) {
      if (user.role === "manager") {
        const clubIds = await getScopedClubIds(user);
        const isMember = await Membership.exists({
          studentId,
          clubId: { $in: clubIds },
          status: "active",
        });
        if (!isMember) {
          return res
            .status(403)
            .json({ message: "Forbidden: student is not a member of your clubs" });
        }
      }
      const map = await computeEngagementForStudents([studentId]);
      const engagement = map.get(String(studentId));
      if (!engagement) {
        return res.status(404).json({ message: "Engagement data not found" });
      }
      return res.status(200).json({ studentId, ...engagement });
    }

    // List mode: all students (admin) or members of manager's clubs.
    const filter = { role: "student" };
    if (user.role === "manager") {
      const clubIds = await getScopedClubIds(user);
      const memberIds = await Membership.distinct("studentId", {
        clubId: { $in: clubIds },
        status: "active",
      });
      filter._id = { $in: memberIds };
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const [students, total] = await Promise.all([
      User.find(filter).select("name email").sort({ name: 1 }).skip(skip).limit(limitNum),
      User.countDocuments(filter),
    ]);

    const engagementMap = await computeEngagementForStudents(students.map((s) => s._id));
    const rows = students.map((s) => ({
      studentId: s._id,
      name: s.name,
      email: s.email,
      ...(engagementMap.get(String(s._id)) || {}),
    }));

    const scores = rows.map((r) => r.score || 0);
    return res.status(200).json({
      students: rows,
      summary: {
        averageScore:
          scores.length > 0
            ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
            : 0,
        total,
      },
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};
