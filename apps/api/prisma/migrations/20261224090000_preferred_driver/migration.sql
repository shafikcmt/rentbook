-- Customer picks a nearby vehicle on the booking form: that driver gets the request first.
-- Additive only.
ALTER TABLE "Trip" ADD COLUMN "preferredDriverId" TEXT;
