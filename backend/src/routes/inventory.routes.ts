import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { inventorySummary } from "../controllers/inventory.controller";

const router = Router();

// Medical Staff only. Admins have no access.
router.use(authenticate, requireRole("MEDICAL_STAFF"));
router.get("/summary", inventorySummary);

export default router;
