-- CreateTable
CREATE TABLE "Duel" (
    "id" TEXT NOT NULL,
    "round" INTEGER NOT NULL,
    "groupId" TEXT NOT NULL,
    "userAId" TEXT NOT NULL,
    "userBId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Duel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Duel_round_groupId_idx" ON "Duel"("round", "groupId");

-- CreateIndex
CREATE UNIQUE INDEX "Duel_round_userAId_key" ON "Duel"("round", "userAId");

-- CreateIndex
CREATE UNIQUE INDEX "Duel_round_userBId_key" ON "Duel"("round", "userBId");
