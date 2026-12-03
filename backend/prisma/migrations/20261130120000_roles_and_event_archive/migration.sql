-- Roles are simplified from SUPER_ADMIN / ADMIN / MEDTECH to ADMIN / MEDICAL_STAFF:
--   SUPER_ADMIN -> ADMIN          (system administration, same privileges as before)
--   ADMIN       -> MEDICAL_STAFF  (the old Admin did blood-bank operations)
--   MEDTECH     -> MEDICAL_STAFF
-- Every account keeps its id, username, password and history; only the role value changes.
-- The audit log's stored role is converted the same way so old entries still display.

CREATE TYPE "Role_new" AS ENUM ('ADMIN', 'MEDICAL_STAFF');

ALTER TABLE "users" ALTER COLUMN "role" TYPE "Role_new" USING (
  CASE "role"::text WHEN 'SUPER_ADMIN' THEN 'ADMIN' ELSE 'MEDICAL_STAFF' END
)::"Role_new";

ALTER TABLE "audit_logs" ALTER COLUMN "userRole" TYPE "Role_new" USING (
  CASE
    WHEN "userRole" IS NULL THEN NULL
    WHEN "userRole"::text = 'SUPER_ADMIN' THEN 'ADMIN'
    ELSE 'MEDICAL_STAFF'
  END
)::"Role_new";

ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";

-- Removing an event that already has records archives it instead of deleting it.
ALTER TABLE "donation_events" ADD COLUMN "archivedAt" TIMESTAMP(3);
CREATE INDEX "donation_events_archivedAt_idx" ON "donation_events"("archivedAt");
