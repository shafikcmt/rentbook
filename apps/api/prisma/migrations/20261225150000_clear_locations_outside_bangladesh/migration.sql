-- Positions saved from a VPN or a computer's network guess (another country) hid every booking
-- from the driver. Forget them; the next real position fills them in again.
UPDATE "Vehicle"
SET location = NULL, lat = NULL, lng = NULL, "locationAt" = NULL
WHERE lat IS NOT NULL
  AND (lat NOT BETWEEN 20.4 AND 26.8 OR lng NOT BETWEEN 87.9 AND 92.8);
