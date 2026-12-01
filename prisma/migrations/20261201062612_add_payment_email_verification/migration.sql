-- CreateTable
CREATE TABLE "teacher_ai_key" (
    "id" TEXT NOT NULL,
    "teacherProfileId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "encryptedApiKey" TEXT NOT NULL,
    "customModel" TEXT,
    "baseURL" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_ai_key_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_credit" (
    "id" TEXT NOT NULL,
    "teacherProfileId" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 50000,
    "dailyAllowance" INTEGER NOT NULL DEFAULT 50000,
    "lastResetDate" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_credit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_credit_ledger" (
    "id" TEXT NOT NULL,
    "teacherProfileId" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "totalTokens" INTEGER NOT NULL DEFAULT 0,
    "creditCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "modelUsed" TEXT,
    "isByok" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teacher_credit_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "teacher_ai_key_teacherProfileId_key" ON "teacher_ai_key"("teacherProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_credit_teacherProfileId_key" ON "teacher_credit"("teacherProfileId");

-- CreateIndex
CREATE INDEX "teacher_credit_ledger_teacherProfileId_createdAt_idx" ON "teacher_credit_ledger"("teacherProfileId", "createdAt");

-- AddForeignKey
ALTER TABLE "teacher_ai_key" ADD CONSTRAINT "teacher_ai_key_teacherProfileId_fkey" FOREIGN KEY ("teacherProfileId") REFERENCES "teacher_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_credit" ADD CONSTRAINT "teacher_credit_teacherProfileId_fkey" FOREIGN KEY ("teacherProfileId") REFERENCES "teacher_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_credit_ledger" ADD CONSTRAINT "teacher_credit_ledger_teacherProfileId_fkey" FOREIGN KEY ("teacherProfileId") REFERENCES "teacher_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
