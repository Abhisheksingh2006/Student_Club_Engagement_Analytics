import { Router } from "express";
import {
  getOverview,
  getClubAnalytics,
  getStudentAnalytics,
  getEngagement,
  getAtRiskStudents,
} from "../controllers/analyticsController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);

router.get("/overview", authorize("admin", "manager"), getOverview);
router.get("/clubs", authorize("admin", "manager"), getClubAnalytics);
router.get("/students", authorize("admin", "manager"), getStudentAnalytics);
router.get("/at-risk", authorize("admin", "manager"), getAtRiskStudents);
router.get("/engagement", getEngagement); // role handled inside (student => self)

export default router;
