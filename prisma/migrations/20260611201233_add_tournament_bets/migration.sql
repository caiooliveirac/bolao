-- CreateEnum
CREATE TYPE "TournamentBetType" AS ENUM ('CHAMPION', 'TOP_SCORER', 'BEST_DEFENSE');

-- CreateEnum
CREATE TYPE "TournamentResultType" AS ENUM ('CHAMPION', 'RUNNER_UP', 'TOP_SCORER', 'BEST_DEFENSE');

-- CreateTable
CREATE TABLE "TournamentBet" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "TournamentBetType" NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TournamentBet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentResult" (
    "type" "TournamentResultType" NOT NULL,
    "value" TEXT NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TournamentResult_pkey" PRIMARY KEY ("type")
);

-- CreateIndex
CREATE UNIQUE INDEX "TournamentBet_userId_type_key" ON "TournamentBet"("userId", "type");

-- AddForeignKey
ALTER TABLE "TournamentBet" ADD CONSTRAINT "TournamentBet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
