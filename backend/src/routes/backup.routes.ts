import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { exportBackup } from "../controllers/backup.controller";

const router = Router();

// Admin only: backup is a system-administration function.
router.get("/export", authenticate, requireRole("ADMIN"), exportBackup);

export default router;
