-- Fase 3 (2/3): Canones -> Equipo.
-- Solo renombra tablas, columnas, secuencias, restricciones e índices; los datos se conservan.

-- ---------- Canones -> Equipo ----------
ALTER TABLE "Canones" RENAME TO "Equipo";
ALTER SEQUENCE "Canones_id_seq" RENAME TO "Equipo_id_seq";
ALTER TABLE "Equipo" RENAME CONSTRAINT "Canones_pkey" TO "Equipo_pkey";
ALTER TABLE "Equipo" RENAME CONSTRAINT "Canones_ubicacionId_fkey" TO "Equipo_ubicacionId_fkey";

-- Tipo del equipo, heredado de su modelo
ALTER TABLE "Equipo" ADD COLUMN "tipoEquipoId" INTEGER;

UPDATE "Equipo" e
SET "tipoEquipoId" = m."tipoEquipoId"
FROM "Modelos" m
WHERE m."id" = e."modeloId";

ALTER TABLE "Equipo" ALTER COLUMN "tipoEquipoId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Equipo_tipoEquipoId_idx" ON "Equipo"("tipoEquipoId");

-- El modelo debe ser del mismo tipo que el equipo: la FK simple pasa a compuesta
ALTER TABLE "Equipo" DROP CONSTRAINT "Canones_modeloId_fkey";
ALTER TABLE "Equipo" ADD CONSTRAINT "Equipo_modeloId_tipoEquipoId_fkey" FOREIGN KEY ("modeloId", "tipoEquipoId") REFERENCES "Modelos"("id", "tipoEquipoId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Equipo" ADD CONSTRAINT "Equipo_tipoEquipoId_fkey" FOREIGN KEY ("tipoEquipoId") REFERENCES "TipoEquipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------- Inspecciones ----------
ALTER TABLE "Inspecciones" RENAME COLUMN "canonId" TO "equipoId";
ALTER TABLE "Inspecciones" RENAME CONSTRAINT "Inspecciones_canonId_fkey" TO "Inspecciones_equipoId_fkey";

-- ---------- AlertasConfig ----------
ALTER TABLE "AlertasConfig" RENAME COLUMN "canonId" TO "equipoId";
ALTER TABLE "AlertasConfig" RENAME CONSTRAINT "AlertasConfig_canonId_fkey" TO "AlertasConfig_equipoId_fkey";
ALTER INDEX "AlertasConfig_canonId_itemId_key" RENAME TO "AlertasConfig_equipoId_itemId_key";

-- ---------- Mantenimientos ----------
ALTER TABLE "Mantenimientos" RENAME COLUMN "canonId" TO "equipoId";
ALTER TABLE "Mantenimientos" RENAME CONSTRAINT "Mantenimientos_canonId_fkey" TO "Mantenimientos_equipoId_fkey";

-- ---------- CanonPiezaInstalada -> EquipoPiezaInstalada ----------
ALTER TABLE "CanonPiezaInstalada" RENAME TO "EquipoPiezaInstalada";
ALTER SEQUENCE "CanonPiezaInstalada_id_seq" RENAME TO "EquipoPiezaInstalada_id_seq";
ALTER TABLE "EquipoPiezaInstalada" RENAME CONSTRAINT "CanonPiezaInstalada_pkey" TO "EquipoPiezaInstalada_pkey";
ALTER TABLE "EquipoPiezaInstalada" RENAME COLUMN "canonId" TO "equipoId";
ALTER TABLE "EquipoPiezaInstalada" RENAME CONSTRAINT "CanonPiezaInstalada_canonId_fkey" TO "EquipoPiezaInstalada_equipoId_fkey";
ALTER TABLE "EquipoPiezaInstalada" RENAME CONSTRAINT "CanonPiezaInstalada_piezaId_fkey" TO "EquipoPiezaInstalada_piezaId_fkey";

-- ---------- HojaVidaCanon -> HojaVidaEquipo ----------
ALTER TABLE "HojaVidaCanon" RENAME TO "HojaVidaEquipo";
ALTER SEQUENCE "HojaVidaCanon_id_seq" RENAME TO "HojaVidaEquipo_id_seq";
ALTER TABLE "HojaVidaEquipo" RENAME CONSTRAINT "HojaVidaCanon_pkey" TO "HojaVidaEquipo_pkey";
ALTER TABLE "HojaVidaEquipo" RENAME COLUMN "canonId" TO "equipoId";
ALTER TABLE "HojaVidaEquipo" RENAME COLUMN "codigoCanon" TO "codigoEquipo";
ALTER TABLE "HojaVidaEquipo" RENAME CONSTRAINT "HojaVidaCanon_canonId_fkey" TO "HojaVidaEquipo_equipoId_fkey";
ALTER INDEX "HojaVidaCanon_canonId_key" RENAME TO "HojaVidaEquipo_equipoId_key";
ALTER INDEX "HojaVidaCanon_codigoCanon_key" RENAME TO "HojaVidaEquipo_codigoEquipo_key";
