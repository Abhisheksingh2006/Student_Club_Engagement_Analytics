import { Router } from "express";
import { updateProfile, changePassword } from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = Router();

router.patch("/profile", protect, updateProfile);
router.patch("/change-password", protect, changePassword);

export default router;
