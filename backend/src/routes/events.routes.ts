import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { createEvent, getEvent, listEvents, removeEvent, restoreEvent, updateEvent } from "../controllers/events.controller";

const router = Router();

// Admin and Medical Staff both work with events.
router.use(authenticate, requireRole("ADMIN", "MEDICAL_STAFF"));

router.get("/", listEvents);
router.post("/", createEvent);
router.get("/:id", getEvent);
router.patch("/:id", updateEvent);
router.delete("/:id", removeEvent);
router.post("/:id/restore", restoreEvent);

export default router;
