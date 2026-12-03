import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { listAuditLogs } from "../controllers/auditLogs.controller";

const router = Router();

// Admin only.
router.get("/", authenticate, requireRole("ADMIN"), listAuditLogs);

export default router;
