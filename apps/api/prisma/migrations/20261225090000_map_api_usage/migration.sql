-- Calls to the Barikoi address API, counted per Bangladesh day.
CREATE TABLE "MapApiUsage" (
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "calls" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MapApiUsage_pkey" PRIMARY KEY ("day","kind")
);
