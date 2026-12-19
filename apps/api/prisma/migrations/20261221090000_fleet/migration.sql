-- Fleet owners: drivers who drive an owner's vehicles. Additive only, no data changes.

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "fleetOwnerId" TEXT;

-- CreateIndex
CREATE INDEX "User_fleetOwnerId_idx" ON "User"("fleetOwnerId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_fleetOwnerId_fkey" FOREIGN KEY ("fleetOwnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
