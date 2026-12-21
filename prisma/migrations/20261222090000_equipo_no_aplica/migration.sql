-- Fase 8b: un equipo se puede marcar «no aplica» (con motivo) en una jornada.
-- Solo agrega dos columnas con valor por defecto; no cambia filas existentes.

-- AlterTable
ALTER TABLE "Inspecciones" ADD COLUMN     "motivoNoAplica" TEXT,
ADD COLUMN     "noAplica" BOOLEAN NOT NULL DEFAULT false;

