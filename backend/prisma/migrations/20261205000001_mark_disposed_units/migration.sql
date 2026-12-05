-- Units that were already recorded as disposed (a "Disposed" entry in their history)
-- move to the new final status, so they leave the Not Usable / Expired counts and
-- show up on the Issued and Disposed Blood Units page. Their history is not touched.
UPDATE "blood_units"
SET "status" = 'Disposed'
WHERE "status" IN ('Not Usable', 'Expired')
  AND "id" IN (SELECT "unitId" FROM "unit_activities" WHERE "action" = 'Disposed');
