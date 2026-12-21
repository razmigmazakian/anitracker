-- CreateEnum
CREATE TYPE "ListStatus" AS ENUM ('watching', 'planned', 'completed', 'onHold', 'dropped');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ListEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "animeId" TEXT NOT NULL,
    "status" "ListStatus" NOT NULL,
    "episodesWatched" INTEGER NOT NULL DEFAULT 0,
    "score" DOUBLE PRECISION,
    "notes" VARCHAR(200),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ListEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "ListEntry_userId_animeId_key" ON "ListEntry"("userId", "animeId");

-- AddForeignKey
ALTER TABLE "ListEntry" ADD CONSTRAINT "ListEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Match the Expo entry form even for writes outside the API.
ALTER TABLE "ListEntry"
    ADD CONSTRAINT "ListEntry_episodes_check" CHECK ("episodesWatched" >= 0),
    ADD CONSTRAINT "ListEntry_score_check" CHECK ("score" BETWEEN 1 AND 10),
    ADD CONSTRAINT "ListEntry_animeId_check" CHECK (length(trim("animeId")) > 0);

-- Only the backend's table owner should access these tables via Supabase.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ListEntry" ENABLE ROW LEVEL SECURITY;
