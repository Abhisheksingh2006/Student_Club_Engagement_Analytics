import Club from "../models/Club.js";
import Membership from "../models/Membership.js";
import User from "../models/User.js";

const parseTags = (tags) => {
  if (Array.isArray(tags)) return tags.map((t) => String(t).trim()).filter(Boolean);
  if (typeof tags === "string") {
    return tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
};

export const createClub = async (req, res, next) => {
  try {
    const { name, description, category, tags, logo, managerId, status } = req.body;

    if (!name || !description || !category || !managerId) {
      return res.status(400).json({ message: "Name, description, category, and managerId are required" });
    }

    const manager = await User.findById(managerId);
    if (!manager || manager.role !== "manager") {
      return res.status(400).json({ message: "managerId must belong to a user with the manager role" });
    }

    const club = await Club.create({
      name,
      description,
      category,
      tags: parseTags(tags),
      logo: logo || "",
      managerId,
      status: status === "inactive" ? "inactive" : "active",
    });

    const populated = await club.populate("managerId", "name email role");
    return res.status(201).json({ club: populated });
  } catch (error) {
    next(error);
  }
};

export const getClubs = async (req, res, next) => {
  try {
    const { search, category, status, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (category) {
      filter.category = { $regex: `^${String(category).trim()}$`, $options: "i" };
    }

    if (status) {
      filter.status = status;
    }

    if (search) {
      const q = String(search).trim();
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { category: { $regex: q, $options: "i" } },
        { tags: { $regex: q, $options: "i" } },
      ];
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const [clubs, total] = await Promise.all([
      Club.find(filter)
        .populate("managerId", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Club.countDocuments(filter),
    ]);

    // Attach member counts for the returned clubs.
    const clubIds = clubs.map((c) => c._id);
    const counts = await Membership.aggregate([
      { $match: { clubId: { $in: clubIds }, status: "active" } },
      { $group: { _id: "$clubId", count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

    const data = clubs.map((club) => ({
      ...club.toObject(),
      memberCount: countMap.get(String(club._id)) || 0,
    }));

    return res.status(200).json({
      clubs: data,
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

export const getClubById = async (req, res, next) => {
  try {
    const club = await Club.findById(req.params.id).populate("managerId", "name email role");
    if (!club) {
      return res.status(404).json({ message: "Club not found" });
    }

    const memberCount = await Membership.countDocuments({ clubId: club._id, status: "active" });

    let isMember = false;
    if (req.user) {
      const membership = await Membership.findOne({
        clubId: club._id,
        studentId: req.user._id,
        status: "active",
      });
      isMember = !!membership;
    }

    return res.status(200).json({
      club: {
        ...club.toObject(),
        memberCount,
        isMember,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateClub = async (req, res, next) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: "Club not found" });
    }

    const isAdmin = req.user.role === "admin";
    const isAssignedManager =
      req.user.role === "manager" && String(club.managerId) === String(req.user._id);

    if (!isAdmin && !isAssignedManager) {
      return res.status(403).json({ message: "Forbidden: you cannot update this club" });
    }

    const allowed = ["name", "description", "category", "tags", "logo", "status"];
    // Only admin can reassign manager.
    if (isAdmin) allowed.push("managerId");

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        if (key === "tags") {
          club.tags = parseTags(req.body.tags);
        } else if (key === "managerId") {
          const manager = await User.findById(req.body.managerId);
          if (!manager || manager.role !== "manager") {
            return res.status(400).json({ message: "managerId must belong to a user with the manager role" });
          }
          club.managerId = req.body.managerId;
        } else {
          club[key] = req.body[key];
        }
      }
    }

    await club.save();
    const populated = await club.populate("managerId", "name email role");
    return res.status(200).json({ club: populated });
  } catch (error) {
    next(error);
  }
};

export const deleteClub = async (req, res, next) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: "Club not found" });
    }

    // Soft-delete / deactivate to preserve history.
    club.status = "inactive";
    await club.save();

    return res.status(200).json({ message: "Club deactivated successfully", club });
  } catch (error) {
    next(error);
  }
};

export const joinClub = async (req, res, next) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: "Club not found" });
    }

    if (club.status !== "active") {
      return res.status(400).json({ message: "Cannot join an inactive club" });
    }

    const studentId = req.user._id;

    const existing = await Membership.findOne({ studentId, clubId: club._id });
    if (existing) {
      if (existing.status === "active") {
        return res.status(409).json({ message: "You are already a member of this club" });
      }
      // Re-join: reactivate existing membership.
      existing.status = "active";
      existing.joinedAt = new Date();
      await existing.save();
      return res.status(200).json({ message: "Joined club successfully", membership: existing });
    }

    const membership = await Membership.create({
      studentId,
      clubId: club._id,
      status: "active",
    });

    return res.status(201).json({ message: "Joined club successfully", membership });
  } catch (error) {
    // Handle race-condition duplicate key.
    if (error.code === 11000) {
      return res.status(409).json({ message: "You are already a member of this club" });
    }
    next(error);
  }
};

export const leaveClub = async (req, res, next) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: "Club not found" });
    }

    const membership = await Membership.findOne({
      studentId: req.user._id,
      clubId: club._id,
      status: "active",
    });

    if (!membership) {
      return res.status(404).json({ message: "Active membership not found for this club" });
    }

    membership.status = "left";
    await membership.save();

    return res.status(200).json({ message: "Left club successfully" });
  } catch (error) {
    next(error);
  }
};

export const getClubMembers = async (req, res, next) => {
  try {
    const club = await Club.findById(req.params.id);
    if (!club) {
      return res.status(404).json({ message: "Club not found" });
    }

    // Only admin or the assigned manager can view full member details.
    const isAdmin = req.user.role === "admin";
    const isAssignedManager =
      req.user.role === "manager" && String(club.managerId) === String(req.user._id);
    if (!isAdmin && !isAssignedManager) {
      return res.status(403).json({ message: "Forbidden: you cannot view this club's members" });
    }

    const { page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const filter = { clubId: club._id, status: "active" };
    const [memberships, total] = await Promise.all([
      Membership.find(filter)
        .populate("studentId", "name email branch semester interests")
        .sort({ joinedAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Membership.countDocuments(filter),
    ]);

    return res.status(200).json({
      members: memberships,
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

export const getMyClubs = async (req, res, next) => {
  try {
    const memberships = await Membership.find({ studentId: req.user._id, status: "active" })
      .populate({
        path: "clubId",
        populate: { path: "managerId", select: "name email" },
      })
      .sort({ joinedAt: -1 });

    const clubs = memberships
      .filter((m) => m.clubId) // guard against deleted clubs
      .map((m) => ({
        membershipId: m._id,
        joinedAt: m.joinedAt,
        club: m.clubId,
      }));

    return res.status(200).json({ clubs });
  } catch (error) {
    next(error);
  }
};
