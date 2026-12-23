import Event from "../models/Event.js";
import Registration from "../models/Registration.js";
import Club from "../models/Club.js";

const canManageClub = async (user, clubId) => {
  if (user.role === "admin") return true;
  if (user.role !== "manager") return false;
  const club = await Club.findById(clubId).select("managerId");
  return !!club && String(club.managerId) === String(user._id);
};

export const createEvent = async (req, res, next) => {
  try {
    const {
      title,
      description,
      clubId,
      date,
      startTime,
      endTime,
      venue,
      category,
      registrationDeadline,
      capacity,
      status,
    } = req.body;

    if (!title || !description || !clubId || !date) {
      return res.status(400).json({ message: "title, description, clubId, and date are required" });
    }

    const allowed = await canManageClub(req.user, clubId);
    if (!allowed) {
      return res.status(403).json({ message: "Forbidden: you cannot create events for this club" });
    }

    const event = await Event.create({
      title,
      description,
      clubId,
      date: new Date(date),
      startTime,
      endTime,
      venue,
      category,
      registrationDeadline: registrationDeadline ? new Date(registrationDeadline) : undefined,
      capacity: Number(capacity) || 0,
      status: status || "upcoming",
      createdBy: req.user._id,
    });

    const populated = await event.populate({ path: "clubId", select: "name category" });
    return res.status(201).json({ event: populated });
  } catch (error) {
    next(error);
  }
};

export const getEvents = async (req, res, next) => {
  try {
    const { search, clubId, category, status, upcoming, past, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (clubId) filter.clubId = clubId;
    if (category) filter.category = { $regex: `^${String(category).trim()}$`, $options: "i" };
    if (status) filter.status = status;

    if (upcoming === "true") {
      filter.date = { $gte: new Date() };
    }
    if (past === "true") {
      filter.date = { $lt: new Date() };
    }

    if (search) {
      const q = String(search).trim();
      filter.$or = [
        { title: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { venue: { $regex: q, $options: "i" } },
        { category: { $regex: q, $options: "i" } },
      ];
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const [events, total] = await Promise.all([
      Event.find(filter)
        .populate({ path: "clubId", select: "name category" })
        .sort({ date: upcoming === "true" ? 1 : -1 })
        .skip(skip)
        .limit(limitNum),
      Event.countDocuments(filter),
    ]);

    // Attach registration counts.
    const eventIds = events.map((e) => e._id);
    const counts = await Registration.aggregate([
      { $match: { eventId: { $in: eventIds }, status: { $ne: "cancelled" } } },
      { $group: { _id: "$eventId", count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

    // If a student is logged in, also indicate their registration status.
    let registrationMap = new Map();
    if (req.user && req.user.role === "student") {
      const regs = await Registration.find({
        eventId: { $in: eventIds },
        studentId: req.user._id,
      });
      registrationMap = new Map(regs.map((r) => [String(r.eventId), r.status]));
    }

    const data = events.map((event) => ({
      ...event.toObject(),
      registeredCount: countMap.get(String(event._id)) || 0,
      myRegistrationStatus: registrationMap.get(String(event._id)) || null,
    }));

    return res.status(200).json({
      events: data,
      pagination: { total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const getEventById = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id).populate({
      path: "clubId",
      select: "name category managerId",
      populate: { path: "managerId", select: "name email" },
    });

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const registeredCount = await Registration.countDocuments({
      eventId: event._id,
      status: { $ne: "cancelled" },
    });

    let myRegistration = null;
    if (req.user) {
      myRegistration = await Registration.findOne({
        eventId: event._id,
        studentId: req.user._id,
      });
    }

    return res.status(200).json({
      event: {
        ...event.toObject(),
        registeredCount,
        myRegistrationStatus: myRegistration ? myRegistration.status : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const allowed = await canManageClub(req.user, event.clubId);
    if (!allowed) {
      return res.status(403).json({ message: "Forbidden: you cannot update this event" });
    }

    const fields = [
      "title",
      "description",
      "date",
      "startTime",
      "endTime",
      "venue",
      "category",
      "registrationDeadline",
      "capacity",
      "status",
    ];

    for (const key of fields) {
      if (req.body[key] !== undefined) {
        if (key === "date" || key === "registrationDeadline") {
          event[key] = new Date(req.body[key]);
        } else if (key === "capacity") {
          event.capacity = Number(req.body[key]) || 0;
        } else {
          event[key] = req.body[key];
        }
      }
    }

    await event.save();
    const populated = await event.populate({ path: "clubId", select: "name category" });
    return res.status(200).json({ event: populated });
  } catch (error) {
    next(error);
  }
};

export const cancelEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const allowed = await canManageClub(req.user, event.clubId);
    if (!allowed) {
      return res.status(403).json({ message: "Forbidden: you cannot cancel this event" });
    }

    event.status = "cancelled";
    await event.save();

    // Cancel outstanding registrations.
    await Registration.updateMany(
      { eventId: event._id, status: "registered" },
      { status: "cancelled" }
    );

    return res.status(200).json({ message: "Event cancelled successfully", event });
  } catch (error) {
    next(error);
  }
};

export const registerForEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    if (event.status === "cancelled") {
      return res.status(400).json({ message: "Event is cancelled" });
    }

    if (event.status === "completed") {
      return res.status(400).json({ message: "Event has already ended" });
    }

    if (event.registrationDeadline && new Date() > event.registrationDeadline) {
      return res.status(400).json({ message: "Registration deadline has passed" });
    }

    const studentId = req.user._id;

    const existing = await Registration.findOne({ eventId: event._id, studentId });
    if (existing) {
      if (existing.status === "cancelled") {
        // Re-register: reset to registered.
        existing.status = "registered";
        existing.registeredAt = new Date();
        await existing.save();
        return res.status(200).json({ message: "Registered for event", registration: existing });
      }
      return res.status(409).json({ message: "You are already registered for this event" });
    }

    // Capacity check.
    if (event.capacity > 0) {
      const registeredCount = await Registration.countDocuments({
        eventId: event._id,
        status: { $ne: "cancelled" },
      });
      if (registeredCount >= event.capacity) {
        return res.status(400).json({ message: "Event is at full capacity" });
      }
    }

    const registration = await Registration.create({
      studentId,
      eventId: event._id,
      status: "registered",
    });

    return res.status(201).json({ message: "Registered for event", registration });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "You are already registered for this event" });
    }
    next(error);
  }
};

export const cancelRegistration = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const registration = await Registration.findOne({
      eventId: event._id,
      studentId: req.user._id,
    });

    if (!registration) {
      return res.status(404).json({ message: "Registration not found" });
    }

    if (registration.status === "cancelled") {
      return res.status(400).json({ message: "Registration is already cancelled" });
    }

    if (registration.status === "attended" || registration.status === "absent") {
      return res.status(400).json({ message: "Cannot cancel after attendance is marked" });
    }

    registration.status = "cancelled";
    await registration.save();

    return res.status(200).json({ message: "Registration cancelled" });
  } catch (error) {
    next(error);
  }
};

export const getEventRegistrations = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const allowed = await canManageClub(req.user, event.clubId);
    if (!allowed) {
      return res.status(403).json({ message: "Forbidden: you cannot view this event's registrations" });
    }

    const { status, page = 1, limit = 20 } = req.query;
    const filter = { eventId: event._id };
    if (status) filter.status = status;

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const [registrations, total] = await Promise.all([
      Registration.find(filter)
        .populate("studentId", "name email branch semester")
        .sort({ registeredAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Registration.countDocuments(filter),
    ]);

    return res.status(200).json({
      registrations,
      pagination: { total, page: pageNum, limit: limitNum, pages: Math.ceil(total / limitNum) || 1 },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyRegistrations = async (req, res, next) => {
  try {
    const { status, upcoming, past } = req.query;
    const filter = { studentId: req.user._id };

    if (status) filter.status = status;

    const query = Registration.find(filter).sort({ registeredAt: -1 });

    if (upcoming === "true") {
      // Filter after populate is simpler with $lookup-free approach.
      const regs = await Registration.find(filter)
        .populate({ path: "eventId", populate: { path: "clubId", select: "name category" } })
        .sort({ registeredAt: -1 });

      const now = new Date();
      const filtered = regs.filter((r) => r.eventId && r.eventId.date >= now);
      return res.status(200).json({ registrations: filtered });
    }

    if (past === "true") {
      const regs = await Registration.find(filter)
        .populate({ path: "eventId", populate: { path: "clubId", select: "name category" } })
        .sort({ registeredAt: -1 });

      const now = new Date();
      const filtered = regs.filter((r) => r.eventId && r.eventId.date < now);
      return res.status(200).json({ registrations: filtered });
    }

    const registrations = await query.populate({
      path: "eventId",
      populate: { path: "clubId", select: "name category" },
    });

    return res.status(200).json({ registrations });
  } catch (error) {
    next(error);
  }
};
