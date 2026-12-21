-- Fase 3 (1/3): tipos de equipo.
-- Crea TipoEquipo, registra "Cañón de aire" y le asigna todos los modelos existentes.
-- No borra ni recrea datos.

-- CreateTable
CREATE TABLE "TipoEquipo" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "icono" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TipoEquipo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TipoEquipo_nombre_key" ON "TipoEquipo"("nombre");

-- Tipo inicial: todos los registros heredados son cañones de aire
INSERT INTO "TipoEquipo" ("nombre", "descripcion", "icono", "updatedAt")
VALUES ('Cañón de aire', 'Cañones de aire para limpieza de ductos, ciclones y tolvas', 'wind', CURRENT_TIMESTAMP);

-- Modelos pasa a pertenecer a un tipo: columna nullable, relleno y luego NOT NULL
ALTER TABLE "Modelos" ADD COLUMN "tipoEquipoId" INTEGER;

UPDATE "Modelos"
SET "tipoEquipoId" = (SELECT "id" FROM "TipoEquipo" WHERE "nombre" = 'Cañón de aire');

ALTER TABLE "Modelos" ALTER COLUMN "tipoEquipoId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Modelos_tipoEquipoId_nombre_key" ON "Modelos"("tipoEquipoId", "nombre");

-- CreateIndex (destino de la FK compuesta Equipo(modeloId, tipoEquipoId))
CREATE UNIQUE INDEX "Modelos_id_tipoEquipoId_key" ON "Modelos"("id", "tipoEquipoId");

-- AddForeignKey
ALTER TABLE "Modelos" ADD CONSTRAINT "Modelos_tipoEquipoId_fkey" FOREIGN KEY ("tipoEquipoId") REFERENCES "TipoEquipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
