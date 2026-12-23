import { Router } from "express";
import {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  cancelEvent,
  registerForEvent,
  cancelRegistration,
  getEventRegistrations,
  getMyRegistrations,
} from "../controllers/eventController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();

router.use(protect);

router.get("/mine", authorize("student"), getMyRegistrations);
router.post("/", authorize("admin", "manager"), createEvent);
router.get("/", getEvents);
router.get("/:id/registrations", authorize("admin", "manager"), getEventRegistrations);
router.get("/:id", getEventById);
router.patch("/:id", authorize("admin", "manager"), updateEvent);
router.delete("/:id", authorize("admin", "manager"), cancelEvent);
router.post("/:id/register", authorize("student"), registerForEvent);
router.delete("/:id/register", authorize("student"), cancelRegistration);

export default router;
