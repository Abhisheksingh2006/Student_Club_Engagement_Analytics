import { Router } from "express";
import {
  createClub,
  getClubs,
  getClubById,
  updateClub,
  deleteClub,
  joinClub,
  leaveClub,
  getClubMembers,
  getMyClubs,
} from "../controllers/clubController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);

router.get("/mine", authorize("student"), getMyClubs);
router.post("/", authorize("admin"), createClub);
router.get("/", getClubs);
router.get("/:id/members", authorize("admin", "manager"), getClubMembers);
router.get("/:id", getClubById);
router.patch("/:id", authorize("admin", "manager"), updateClub);
router.delete("/:id", authorize("admin"), deleteClub);
router.post("/:id/join", authorize("student"), joinClub);
router.delete("/:id/leave", authorize("student"), leaveClub);

export default router;
