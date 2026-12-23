import Feedback from "../models/Feedback.js";
import Event from "../models/Event.js";
import Registration from "../models/Registration.js";

export const submitFeedback = async (req, res, next) => {
  try {
    const { eventId, rating, comment } = req.body;

    if (!eventId) {
      return res.status(400).json({ message: "eventId is required" });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: "Rating must be an integer between 1 and 5" });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    if (event.status === "cancelled") {
      return res.status(400).json({ message: "Cannot submit feedback for a cancelled event" });
    }

    // Feedback is only accepted after the event has taken place.
    const hasEnded = event.status === "completed" || new Date(event.date) < new Date();
    if (!hasEnded) {
      return res.status(400).json({ message: "Feedback can only be submitted after the event" });
    }

    // Only students registered for the event can submit feedback.
    const registration = await Registration.findOne({
      eventId: event._id,
      studentId: req.user._id,
      status: { $ne: "cancelled" },
    });
    if (!registration) {
      return res.status(403).json({ message: "Only registered participants can submit feedback" });
    }

    const existing = await Feedback.findOne({ eventId: event._id, studentId: req.user._id });
    if (existing) {
      return res.status(409).json({ message: "You have already submitted feedback for this event" });
    }

    const feedback = await Feedback.create({
      studentId: req.user._id,
      eventId: event._id,
      rating: numericRating,
      comment: comment || "",
    });

    return res.status(201).json({ message: "Feedback submitted", feedback });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "You have already submitted feedback for this event" });
    }
    next(error);
  }
};

export const getEventFeedback = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const feedback = await Feedback.find({ eventId: event._id })
      .populate("studentId", "name")
      .sort({ createdAt: -1 });

    const count = feedback.length;
    const average = count > 0
      ? Math.round((feedback.reduce((sum, f) => sum + f.rating, 0) / count) * 10) / 10
      : 0;

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const f of feedback) {
      distribution[f.rating] = (distribution[f.rating] || 0) + 1;
    }

    // Let the requesting student know whether they already submitted.
    let myFeedback = null;
    if (req.user) {
      myFeedback = feedback.find((f) => String(f.studentId?._id || f.studentId) === String(req.user._id)) || null;
    }

    return res.status(200).json({
      feedback,
      summary: { count, average, distribution },
      myFeedback,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyFeedback = async (req, res, next) => {
  try {
    const feedback = await Feedback.find({ studentId: req.user._id })
      .populate({ path: "eventId", select: "title date status", populate: { path: "clubId", select: "name" } })
      .sort({ createdAt: -1 });

    return res.status(200).json({ feedback });
  } catch (error) {
    next(error);
  }
};
