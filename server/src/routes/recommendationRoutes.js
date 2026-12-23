import { Router } from "express";
import {
  getRecommendedClubs,
  getRecommendedEvents,
} from "../controllers/recommendationController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect, authorize("student"));

router.get("/clubs", getRecommendedClubs);
router.get("/events", getRecommendedEvents);

export default router;
