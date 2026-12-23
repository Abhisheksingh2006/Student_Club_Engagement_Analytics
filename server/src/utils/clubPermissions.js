import Club from "../models/Club.js";

/**
 * Returns true when the user is allowed to manage the given club:
 * - admins can manage any club
 * - managers can manage only clubs assigned to them
 */
export const canManageClub = async (user, clubId) => {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.role !== "manager") return false;
  const club = await Club.findById(clubId).select("managerId");
  return !!club && String(club.managerId) === String(user._id);
};
