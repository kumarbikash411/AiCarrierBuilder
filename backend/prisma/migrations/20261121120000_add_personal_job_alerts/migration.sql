ALTER TABLE "User"
ADD COLUMN "jobAlertsEmail" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "jobAlertsWhatsapp" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "jobAlertsWhatsappPhone" TEXT,
ADD COLUMN "jobAlertsEmailSentAt" TIMESTAMP(3),
ADD COLUMN "jobAlertsWhatsappSentAt" TIMESTAMP(3);
