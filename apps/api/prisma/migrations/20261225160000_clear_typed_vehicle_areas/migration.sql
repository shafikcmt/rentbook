-- Drivers could type their area for a short time (PR #24). Those positions have no time; drop them
-- so bookings are matched only from real device positions.
UPDATE "Vehicle" SET "location" = NULL, "lat" = NULL, "lng" = NULL
WHERE "locationAt" IS NULL AND ("location" IS NOT NULL OR "lat" IS NOT NULL);
