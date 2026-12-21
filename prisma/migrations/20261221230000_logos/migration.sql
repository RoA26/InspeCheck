-- Fase 8: logos de los documentos (hasta 3; la imagen vive en uploads/logos).
-- Solo agrega una tabla: no toca filas existentes.

-- CreateTable
CREATE TABLE "Logo" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "archivo" TEXT NOT NULL,
    "archivoPng" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ancho" INTEGER NOT NULL,
    "alto" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Logo_pkey" PRIMARY KEY ("id")
);

