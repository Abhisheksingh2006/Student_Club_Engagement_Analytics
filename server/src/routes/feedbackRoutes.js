import { Router } from "express";
import {
  submitFeedback,
  getEventFeedback,
  getMyFeedback,
} from "../controllers/feedbackController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);

router.get("/mine", authorize("student"), getMyFeedback);
router.post("/", authorize("student"), submitFeedback);
router.get("/event/:eventId", getEventFeedback);

export default router;
