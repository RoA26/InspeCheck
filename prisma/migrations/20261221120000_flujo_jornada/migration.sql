-- Flujo de la jornada: pausar, retomar, cancelar y autoguardado por ítem.
-- Conserva los datos: solo agrega columnas y restricciones.

-- Las inspecciones existentes se guardaron completas (el guardado exigía los
-- obligatorios); las nuevas nacen como borrador hasta "Guardar".
ALTER TABLE "Inspecciones" ADD COLUMN "completa" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Inspecciones" ALTER COLUMN "completa" SET DEFAULT false;

-- Una inspección por equipo y jornada (el autoguardado la actualiza en su lugar)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "Inspecciones" GROUP BY "jornadaId", "equipoId" HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Hay inspecciones repetidas para un mismo equipo y jornada; depúralas antes de migrar';
  END IF;
END $$;
CREATE UNIQUE INDEX "Inspecciones_jornadaId_equipoId_key" ON "Inspecciones"("jornadaId", "equipoId");

ALTER TABLE "JornadasInspeccion" ADD COLUMN "canceladaPorId" INTEGER,
ADD COLUMN "equipoActualId" INTEGER,
ADD COLUMN "motivoCancelacion" TEXT;

ALTER TABLE "JornadasInspeccion" ADD CONSTRAINT "JornadasInspeccion_equipoActualId_fkey" FOREIGN KEY ("equipoActualId") REFERENCES "Equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "JornadasInspeccion" ADD CONSTRAINT "JornadasInspeccion_canceladaPorId_fkey" FOREIGN KEY ("canceladaPorId") REFERENCES "Usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Estados válidos de la jornada
ALTER TABLE "JornadasInspeccion" ADD CONSTRAINT "JornadasInspeccion_estado_check"
  CHECK ("estado" IN ('en_progreso', 'pausada', 'finalizado', 'cancelada'));
