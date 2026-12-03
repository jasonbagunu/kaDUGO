import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { checkAvailability, createUser, listUsers, setUserStatus, updateUser } from "../controllers/users.controller";

const router = Router();

// Admin only. The controller further limits WHICH accounts
// each of them may see and change (never their own).
router.use(authenticate, requireRole("ADMIN"));

router.get("/", listUsers);
router.get("/availability", checkAvailability);
router.post("/", createUser);
router.patch("/:id", updateUser);
router.patch("/:id/status", setUserStatus);

export default router;
