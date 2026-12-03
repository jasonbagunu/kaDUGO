import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { listTestRecords } from "../controllers/testRecords.controller";

const router = Router();

router.use(authenticate, requireRole("MEDICAL_STAFF"));
router.get("/", listTestRecords);

export default router;
