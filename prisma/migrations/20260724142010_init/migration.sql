-- CreateTable
CREATE TABLE "Usuarios" (
    "id" SERIAL NOT NULL,
    "user" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fechaExpiracion" TIMESTAMP(3),
    "enLinea" BOOLEAN NOT NULL DEFAULT false,
    "ultimaConexion" TIMESTAMP(3),
    "ultimaDesconexion" TIMESTAMP(3),

    CONSTRAINT "Usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ubicaciones" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ubicaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Modelos" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Modelos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Canones" (
    "id" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "serie" TEXT,
    "modeloId" INTEGER NOT NULL,
    "ubicacionId" INTEGER NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'activo',
    "descripcion" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Canones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChecklistItems" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "tipo" TEXT NOT NULL,
    "orden" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "critico" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChecklistItems_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UbicacionChecklist" (
    "ubicacionId" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL,

    CONSTRAINT "UbicacionChecklist_pkey" PRIMARY KEY ("ubicacionId","itemId")
);

-- CreateTable
CREATE TABLE "JornadasInspeccion" (
    "id" SERIAL NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "ubicacionId" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "horaInicio" TIMESTAMP(3),
    "horaFin" TIMESTAMP(3),
    "estado" TEXT NOT NULL,
    "observacionGeneral" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JornadasInspeccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inspecciones" (
    "id" SERIAL NOT NULL,
    "jornadaId" INTEGER NOT NULL,
    "canonId" INTEGER NOT NULL,
    "horaInicio" TIMESTAMP(3),
    "horaFin" TIMESTAMP(3),
    "observacion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Inspecciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RespuestasChecklist" (
    "id" SERIAL NOT NULL,
    "inspeccionId" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,
    "estado" TEXT NOT NULL,
    "observacion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RespuestasChecklist_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Canones" ADD CONSTRAINT "Canones_modeloId_fkey" FOREIGN KEY ("modeloId") REFERENCES "Modelos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Canones" ADD CONSTRAINT "Canones_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "Ubicaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UbicacionChecklist" ADD CONSTRAINT "UbicacionChecklist_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "Ubicaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UbicacionChecklist" ADD CONSTRAINT "UbicacionChecklist_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ChecklistItems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JornadasInspeccion" ADD CONSTRAINT "JornadasInspeccion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JornadasInspeccion" ADD CONSTRAINT "JornadasInspeccion_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "Ubicaciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inspecciones" ADD CONSTRAINT "Inspecciones_jornadaId_fkey" FOREIGN KEY ("jornadaId") REFERENCES "JornadasInspeccion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inspecciones" ADD CONSTRAINT "Inspecciones_canonId_fkey" FOREIGN KEY ("canonId") REFERENCES "Canones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RespuestasChecklist" ADD CONSTRAINT "RespuestasChecklist_inspeccionId_fkey" FOREIGN KEY ("inspeccionId") REFERENCES "Inspecciones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RespuestasChecklist" ADD CONSTRAINT "RespuestasChecklist_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ChecklistItems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
