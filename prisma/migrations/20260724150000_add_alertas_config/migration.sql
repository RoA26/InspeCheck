-- CreateTable
CREATE TABLE "AlertasConfig" (
    "id" SERIAL NOT NULL,
    "canonId" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,
    "valorFalla" TEXT NOT NULL,
    "critico" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlertasConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AlertasConfig_canonId_itemId_key" ON "AlertasConfig"("canonId", "itemId");

-- AddForeignKey
ALTER TABLE "AlertasConfig" ADD CONSTRAINT "AlertasConfig_canonId_fkey" FOREIGN KEY ("canonId") REFERENCES "Canones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlertasConfig" ADD CONSTRAINT "AlertasConfig_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ChecklistItems"("id") ON DELETE CASCADE ON UPDATE CASCADE;
