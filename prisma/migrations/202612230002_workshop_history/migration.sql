

-- CreateTable
CREATE TABLE "WorkshopStatusChange" (
    "id" TEXT NOT NULL,
    "artisanId" TEXT NOT NULL,
    "fromStatus" "Approval" NOT NULL,
    "toStatus" "Approval" NOT NULL,
    "reason" TEXT,
    "adminId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkshopStatusChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkshopStatusChange_artisanId_createdAt_idx" ON "WorkshopStatusChange"("artisanId", "createdAt");

-- CreateIndex
CREATE INDEX "WorkshopStatusChange_adminId_idx" ON "WorkshopStatusChange"("adminId");

-- AddForeignKey
ALTER TABLE "WorkshopStatusChange" ADD CONSTRAINT "WorkshopStatusChange_artisanId_fkey" FOREIGN KEY ("artisanId") REFERENCES "ArtisanProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopStatusChange" ADD CONSTRAINT "WorkshopStatusChange_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Append only: a recorded decision is never edited or removed.
CREATE FUNCTION reject_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'WorkshopStatusChange is append only';
END $$;
CREATE TRIGGER workshop_history_append_only BEFORE UPDATE OR DELETE ON "WorkshopStatusChange"
  FOR EACH ROW EXECUTE FUNCTION reject_history_change();
