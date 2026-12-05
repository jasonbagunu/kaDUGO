-- 1) Blood units can now have a final "Disposed" status.
--    (The database stores the readable label from @map, so the value is 'Disposed'.)
--    This is in its own migration because PostgreSQL does not let a new enum value
--    be used in the same transaction that adds it; the data update is the next migration.
ALTER TYPE "UnitStatus" ADD VALUE IF NOT EXISTS 'Disposed';

-- 2) Pre-registration: "When was your last blood donation?"
ALTER TABLE "pre_registrations" ADD COLUMN "lastDonationDate" DATE;
ALTER TABLE "pre_registrations" ADD COLUMN "firstTimeDonor" BOOLEAN;
