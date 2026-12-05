import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { createEvent, getEvent, listEvents, removeEvent, restoreEvent, updateEvent } from "../controllers/events.controller";

const router = Router();

// Donation events (with their pre-registrations) are handled by the Medical Staff only.
router.use(authenticate, requireRole("MEDICAL_STAFF"));

router.get("/", listEvents);
router.post("/", createEvent);
router.get("/:id", getEvent);
router.patch("/:id", updateEvent);
router.delete("/:id", removeEvent);
router.post("/:id/restore", restoreEvent);

export default router;
