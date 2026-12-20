-- CreateTable
CREATE TABLE "DespieceCoordenadas" (
    "id" TEXT NOT NULL,
    "canonId" TEXT NOT NULL,
    "vistaIndex" INTEGER NOT NULL DEFAULT 0,
    "piezasJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DespieceCoordenadas_pkey" PRIMARY KEY ("id")
);
