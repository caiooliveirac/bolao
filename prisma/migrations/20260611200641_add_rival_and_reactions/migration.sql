-- AlterTable
ALTER TABLE "User" ADD COLUMN     "rivalId" TEXT;

-- CreateTable
CREATE TABLE "PredictionReaction" (
    "id" TEXT NOT NULL,
    "predictionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PredictionReaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PredictionReaction_predictionId_idx" ON "PredictionReaction"("predictionId");

-- CreateIndex
CREATE UNIQUE INDEX "PredictionReaction_predictionId_userId_key" ON "PredictionReaction"("predictionId", "userId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_rivalId_fkey" FOREIGN KEY ("rivalId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PredictionReaction" ADD CONSTRAINT "PredictionReaction_predictionId_fkey" FOREIGN KEY ("predictionId") REFERENCES "Prediction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PredictionReaction" ADD CONSTRAINT "PredictionReaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
