-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "advancedSide" "MatchSide";

-- CreateTable
CREATE TABLE "BracketPick" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "advancingTeam" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BracketPick_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BracketPick_matchId_idx" ON "BracketPick"("matchId");

-- CreateIndex
CREATE UNIQUE INDEX "BracketPick_userId_matchId_key" ON "BracketPick"("userId", "matchId");

-- AddForeignKey
ALTER TABLE "BracketPick" ADD CONSTRAINT "BracketPick_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
