-- CreateTable
CREATE TABLE "Piezas" (
    "id" SERIAL NOT NULL,
    "modeloId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "codigoParte" TEXT NOT NULL,
    "itemNumero" INTEGER,
    "duracionDias" INTEGER,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Piezas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CanonPiezaInstalada" (
    "id" SERIAL NOT NULL,
    "canonId" INTEGER NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "fechaInstalacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "duracionDiasOverride" INTEGER,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CanonPiezaInstalada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mantenimientos" (
    "id" SERIAL NOT NULL,
    "canonId" INTEGER NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tipo" TEXT NOT NULL,
    "observacionGeneral" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Mantenimientos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MantenimientoDetalle" (
    "id" SERIAL NOT NULL,
    "mantenimientoId" INTEGER NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "accion" TEXT NOT NULL,
    "observacion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MantenimientoDetalle_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Piezas" ADD CONSTRAINT "Piezas_modeloId_fkey" FOREIGN KEY ("modeloId") REFERENCES "Modelos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CanonPiezaInstalada" ADD CONSTRAINT "CanonPiezaInstalada_canonId_fkey" FOREIGN KEY ("canonId") REFERENCES "Canones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CanonPiezaInstalada" ADD CONSTRAINT "CanonPiezaInstalada_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Piezas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mantenimientos" ADD CONSTRAINT "Mantenimientos_canonId_fkey" FOREIGN KEY ("canonId") REFERENCES "Canones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mantenimientos" ADD CONSTRAINT "Mantenimientos_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MantenimientoDetalle" ADD CONSTRAINT "MantenimientoDetalle_mantenimientoId_fkey" FOREIGN KEY ("mantenimientoId") REFERENCES "Mantenimientos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MantenimientoDetalle" ADD CONSTRAINT "MantenimientoDetalle_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Piezas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
