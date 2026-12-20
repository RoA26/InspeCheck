-- CreateTable
CREATE TABLE "ChecklistItemPieza" (
    "itemId" INTEGER NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChecklistItemPieza_pkey" PRIMARY KEY ("itemId","piezaId")
);

-- AddForeignKey
ALTER TABLE "ChecklistItemPieza" ADD CONSTRAINT "ChecklistItemPieza_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ChecklistItems"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChecklistItemPieza" ADD CONSTRAINT "ChecklistItemPieza_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Piezas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
