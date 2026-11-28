ALTER TABLE "JobApplication"
ADD COLUMN "followUpAt" TIMESTAMP(3);

CREATE INDEX "JobApplication_userId_followUpAt_idx"
ON "JobApplication"("userId", "followUpAt");
