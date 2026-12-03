import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth";
import { listPreRegistrations, registerDonorFromPreReg, updatePreRegistration } from "../controllers/preRegistrations.controller";

const router = Router();

router.use(authenticate, requireRole("ADMIN", "MEDICAL_STAFF"));

router.get("/", listPreRegistrations);
router.patch("/:id", updatePreRegistration);

// Creates/links the donor record. Admin does not handle donor records.
router.post("/:id/register-donor", requireRole("MEDICAL_STAFF"), registerDonorFromPreReg);

export default router;
