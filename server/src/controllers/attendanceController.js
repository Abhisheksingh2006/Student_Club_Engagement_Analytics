import Attendance from "../models/Attendance.js";
import Event from "../models/Event.js";
import Registration from "../models/Registration.js";
import { canManageClub } from "../utils/clubPermissions.js";

const VALID_STATUSES = ["present", "absent"];

export const markAttendance = async (req, res, next) => {
  try {
    const { eventId, studentId, status, records } = req.body;

    if (!eventId) {
      return res.status(400).json({ message: "eventId is required" });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const allowed = await canManageClub(req.user, event.clubId);
    if (!allowed) {
      return res.status(403).json({ message: "Forbidden: you cannot mark attendance for this event" });
    }

    // Accept either a single record or a bulk array of records.
    const list = Array.isArray(records) && records.length > 0
      ? records
      : [{ studentId, status }];

    if (list.length === 0) {
      return res.status(400).json({ message: "No attendance records provided" });
    }

    for (const r of list) {
      if (!r.studentId || !VALID_STATUSES.includes(r.status)) {
        return res.status(400).json({ message: "Each record needs a studentId and status of 'present' or 'absent'" });
      }
    }

    // Attendance must be associated with an active event registration.
    const studentIds = list.map((r) => r.studentId);
    const registrations = await Registration.find({
      eventId: event._id,
      studentId: { $in: studentIds },
      status: { $ne: "cancelled" },
    });
    const registeredSet = new Set(registrations.map((r) => String(r.studentId)));
    const notRegistered = studentIds.filter((id) => !registeredSet.has(String(id)));
    if (notRegistered.length > 0) {
      return res.status(400).json({
        message: "Attendance requires an active event registration for every student",
        notRegistered,
      });
    }

    // Upsert: prevents duplicate records while allowing authorized updates.
    const saved = await Promise.all(
      list.map((r) =>
        Attendance.findOneAndUpdate(
          { eventId: event._id, studentId: r.studentId },
          {
            $set: {
              clubId: event.clubId,
              status: r.status,
              markedBy: req.user._id,
              markedAt: new Date(),
            },
          },
          { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        )
      )
    );

    return res.status(200).json({ message: "Attendance saved", attendance: saved });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Duplicate attendance record" });
    }
    next(error);
  }
};

export const getEventAttendance = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const allowed = await canManageClub(req.user, event.clubId);
    if (!allowed) {
      return res.status(403).json({ message: "Forbidden: you cannot view this event's attendance" });
    }

    const attendance = await Attendance.find({ eventId: event._id })
      .populate("studentId", "name email branch semester")
      .populate("markedBy", "name")
      .sort({ markedAt: -1 });

    const present = attendance.filter((a) => a.status === "present").length;
    const absent = attendance.filter((a) => a.status === "absent").length;

    return res.status(200).json({
      attendance,
      summary: {
        marked: attendance.length,
        present,
        absent,
        percentage: attendance.length > 0 ? Math.round((present / attendance.length) * 100) : 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getStudentAttendance = async (req, res, next) => {
  try {
    const { studentId } = req.params;

    const isSelf = req.user.role === "student" && String(req.user._id) === String(studentId);
    const isManagerOrAdmin = req.user.role === "manager" || req.user.role === "admin";
    if (!isSelf && !isManagerOrAdmin) {
      return res.status(403).json({ message: "Forbidden: you cannot view this student's attendance" });
    }

    const attendance = await Attendance.find({ studentId })
      .populate({ path: "eventId", select: "title date status clubId", populate: { path: "clubId", select: "name" } })
      .sort({ markedAt: -1 });

    const present = attendance.filter((a) => a.status === "present").length;
    const marked = attendance.length;

    return res.status(200).json({
      attendance,
      summary: {
        marked,
        present,
        absent: marked - present,
        percentage: marked > 0 ? Math.round((present / marked) * 100) : 0,
      },
    });
  } catch (error) {
    next(error);
  }
};
