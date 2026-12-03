import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { analyticsOverview } from "../controllers/analytics.controller";

const router = Router();

// Medical Staff only. Admins have no access.
router.use(authenticate, requireRole("MEDICAL_STAFF"));
router.get("/overview", analyticsOverview);

export default router;
