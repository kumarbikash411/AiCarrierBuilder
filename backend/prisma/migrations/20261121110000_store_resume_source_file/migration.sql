ALTER TABLE "Resume"
ADD COLUMN "sourceFile" BYTEA,
ADD COLUMN "sourceFileName" TEXT,
ADD COLUMN "sourceMimeType" TEXT;
