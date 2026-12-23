import { Router } from "express";
import { updateProfile, changePassword } from "../controllers/authController.js";
import { listUsers, updateUserRole } from "../controllers/userController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = Router();

router.patch("/profile", protect, updateProfile);
router.patch("/change-password", protect, changePassword);

// Admin user management
router.get("/", protect, authorize("admin"), listUsers);
router.patch("/:id/role", protect, authorize("admin"), updateUserRole);

export default router;
