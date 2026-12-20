-- CreateTable
CREATE TABLE "ColumnMapping" (
    "id" SERIAL NOT NULL,
    "itemId" INTEGER NOT NULL,
    "column" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ColumnMapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ColumnMapping_itemId_key" ON "ColumnMapping"("itemId");

-- AddForeignKey
ALTER TABLE "ColumnMapping" ADD CONSTRAINT "ColumnMapping_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ChecklistItems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
