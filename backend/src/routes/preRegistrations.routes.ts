import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { listPreRegistrations, registerDonorFromPreReg, updatePreRegistration } from "../controllers/preRegistrations.controller";

const router = Router();

// Pre-registrations belong to the donation events, which are Medical Staff only.
router.use(authenticate, requireRole("MEDICAL_STAFF"));

router.get("/", listPreRegistrations);
router.patch("/:id", updatePreRegistration);

// Creates/links the donor record.
router.post("/:id/register-donor", registerDonorFromPreReg);

export default router;
