import { Router } from "express";
import {
  markAttendance,
  getEventAttendance,
  getStudentAttendance,
} from "../controllers/attendanceController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);

router.post("/", authorize("admin", "manager"), markAttendance);
router.get("/student/:studentId", getStudentAttendance);
router.get("/:eventId", authorize("admin", "manager"), getEventAttendance);

export default router;
