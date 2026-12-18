-- AlterTable
ALTER TABLE "Trip" ADD COLUMN     "arrivedAt" TIMESTAMP(3),
ADD COLUMN     "discount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "fromArea" TEXT,
ADD COLUMN     "maxBid" INTEGER,
ADD COLUMN     "minBid" INTEGER,
ADD COLUMN     "source" TEXT,
ADD COLUMN     "toArea" TEXT,
ADD COLUMN     "waitHours" INTEGER,
ADD COLUMN     "waitedMinutes" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "licensePhotoUrl" TEXT,
ADD COLUMN     "nidPhotoUrl" TEXT,
ADD COLUMN     "referralCode" TEXT,
ADD COLUMN     "referredById" TEXT,
ADD COLUMN     "rejectReason" TEXT;

-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "paperUrls" TEXT[],
ADD COLUMN     "rejectReason" TEXT;

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT,
    "vehicleType" "VehicleType",
    "pickupAddress" TEXT,
    "dropAddress" TEXT,
    "source" TEXT,
    "contacted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "Lead_contacted_createdAt_idx" ON "Lead"("contacted", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

