-- Fase 4: despiece genérico por modelo.
-- Planos (Despiece) con la imagen en disco, globos por pieza (DespieceMarcador, en %)
-- y piezas que fallaron en cada inspección (InspeccionPiezaFalla).
-- Las filas de DespieceCoordenadas se convierten antes de borrar la tabla.

-- CreateTable
CREATE TABLE "Despiece" (
    "id" SERIAL NOT NULL,
    "modeloId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "archivo" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ancho" INTEGER NOT NULL,
    "alto" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Despiece_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DespieceMarcador" (
    "id" SERIAL NOT NULL,
    "despieceId" INTEGER NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "modeloId" INTEGER NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "DespieceMarcador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspeccionPiezaFalla" (
    "id" SERIAL NOT NULL,
    "inspeccionId" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "observacion" TEXT,
    "foto" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InspeccionPiezaFalla_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Despiece_modeloId_idx" ON "Despiece"("modeloId");

-- CreateIndex
CREATE UNIQUE INDEX "Despiece_id_modeloId_key" ON "Despiece"("id", "modeloId");

-- CreateIndex
CREATE INDEX "DespieceMarcador_despieceId_idx" ON "DespieceMarcador"("despieceId");

-- CreateIndex
CREATE INDEX "DespieceMarcador_piezaId_idx" ON "DespieceMarcador"("piezaId");

-- CreateIndex
CREATE INDEX "InspeccionPiezaFalla_piezaId_idx" ON "InspeccionPiezaFalla"("piezaId");

-- CreateIndex
CREATE UNIQUE INDEX "InspeccionPiezaFalla_inspeccionId_itemId_piezaId_key" ON "InspeccionPiezaFalla"("inspeccionId", "itemId", "piezaId");

-- CreateIndex
CREATE UNIQUE INDEX "Piezas_id_modeloId_key" ON "Piezas"("id", "modeloId");

-- AddForeignKey
ALTER TABLE "Despiece" ADD CONSTRAINT "Despiece_modeloId_fkey" FOREIGN KEY ("modeloId") REFERENCES "Modelos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DespieceMarcador" ADD CONSTRAINT "DespieceMarcador_despieceId_modeloId_fkey" FOREIGN KEY ("despieceId", "modeloId") REFERENCES "Despiece"("id", "modeloId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DespieceMarcador" ADD CONSTRAINT "DespieceMarcador_piezaId_modeloId_fkey" FOREIGN KEY ("piezaId", "modeloId") REFERENCES "Piezas"("id", "modeloId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspeccionPiezaFalla" ADD CONSTRAINT "InspeccionPiezaFalla_inspeccionId_fkey" FOREIGN KEY ("inspeccionId") REFERENCES "Inspecciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspeccionPiezaFalla" ADD CONSTRAINT "InspeccionPiezaFalla_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ChecklistItems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspeccionPiezaFalla" ADD CONSTRAINT "InspeccionPiezaFalla_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Piezas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Coordenadas dentro del plano, en porcentaje
ALTER TABLE "DespieceMarcador" ADD CONSTRAINT "DespieceMarcador_xy_rango"
  CHECK ("x" >= 0 AND "x" <= 100 AND "y" >= 0 AND "y" <= 100);

-- ============================================================
-- Conversión de DespieceCoordenadas (JSON por clave y vista)
-- ============================================================

-- Una fila sin modelo no se puede ubicar: se aborta para no perder datos.
DO $$
DECLARE
  sin_modelo INTEGER;
BEGIN
  SELECT count(*) INTO sin_modelo
  FROM "DespieceCoordenadas"
  WHERE "modeloId" IS NULL AND jsonb_array_length("piezasJson"::jsonb) > 0;
  IF sin_modelo > 0 THEN
    RAISE EXCEPTION 'Hay % despiece(s) en DespieceCoordenadas sin modelo asociado. Asigna "modeloId" antes de migrar.', sin_modelo;
  END IF;
END $$;

CREATE TEMP TABLE "_despieces" AS
SELECT d."id" AS doc_id,
       nextval(pg_get_serial_sequence('"Despiece"', 'id'))::INTEGER AS nuevo_id,
       d."modeloId",
       lower(d."clave") AS clave,
       d."vistaIndex"
FROM "DespieceCoordenadas" d
WHERE d."modeloId" IS NOT NULL;

CREATE TEMP TABLE "_coordenadas" AS
SELECT d."id" AS doc_id,
       d."modeloId",
       d."vistaIndex",
       (p.elem->>'id')::NUMERIC::INTEGER AS item,
       p.elem
FROM "DespieceCoordenadas" d
CROSS JOIN LATERAL jsonb_array_elements(d."piezasJson"::jsonb) AS p(elem)
WHERE d."modeloId" IS NOT NULL;

-- Piezas que solo existían en el JSON
INSERT INTO "Piezas" ("modeloId", "nombre", "codigoParte", "itemNumero", "updatedAt")
SELECT DISTINCT ON (c."modeloId", c.item)
       c."modeloId",
       COALESCE(NULLIF(c.elem->>'descripcion', ''), 'Pieza ' || c.item),
       COALESCE(c.elem->>'noParte', ''),
       c.item,
       CURRENT_TIMESTAMP
FROM "_coordenadas" c
WHERE NOT EXISTS (
  SELECT 1 FROM "Piezas" p WHERE p."modeloId" = c."modeloId" AND p."itemNumero" = c.item
)
ORDER BY c."modeloId", c.item, c."vistaIndex";

-- Un plano por fila. La imagen era un archivo de public/diagramas: queda en uploads/legado/.
INSERT INTO "Despiece" ("id", "modeloId", "nombre", "orden", "archivo", "mime", "ancho", "alto", "updatedAt")
SELECT nuevo_id,
       "modeloId",
       'Vista ' || ("vistaIndex" + 1),
       "vistaIndex",
       CASE
         WHEN clave = 'destroyer' AND "vistaIndex" = 0 THEN 'legado/destroyerDespiece.png'
         WHEN clave IN ('destroyer', 'xhv') THEN 'legado/prueba.png'
         ELSE 'legado/' || clave || '_v' || "vistaIndex" || '.png'
       END,
       'image/png',
       CASE
         WHEN clave = 'destroyer' AND "vistaIndex" = 0 THEN 802
         WHEN clave IN ('destroyer', 'xhv') THEN 1836
         ELSE 1000
       END,
       CASE
         WHEN clave = 'destroyer' AND "vistaIndex" = 0 THEN 1961
         WHEN clave IN ('destroyer', 'xhv') THEN 857
         ELSE 1000
       END,
       CURRENT_TIMESTAMP
FROM "_despieces";

-- Un globo por pieza del JSON, en su punto central
INSERT INTO "DespieceMarcador" ("despieceId", "piezaId", "modeloId", "x", "y")
SELECT dp.nuevo_id,
       (SELECT min(p."id") FROM "Piezas" p WHERE p."modeloId" = c."modeloId" AND p."itemNumero" = c.item),
       c."modeloId",
       LEAST(GREATEST(COALESCE((c.elem->>'x')::DOUBLE PRECISION, 50), 0), 100),
       LEAST(GREATEST(COALESCE((c.elem->>'y')::DOUBLE PRECISION, 50), 0), 100)
FROM "_coordenadas" c
JOIN "_despieces" dp ON dp.doc_id = c.doc_id;

-- Verificación: un plano por fila convertida y un globo por pieza del JSON
DO $$
DECLARE
  filas INTEGER; planos INTEGER; piezas_json INTEGER; globos INTEGER;
BEGIN
  SELECT count(*) INTO filas FROM "_despieces";
  SELECT count(*) INTO planos FROM "Despiece";
  SELECT count(*) INTO piezas_json FROM "_coordenadas";
  SELECT count(*) INTO globos FROM "DespieceMarcador";
  IF filas <> planos OR piezas_json <> globos THEN
    RAISE EXCEPTION 'Conversión incompleta: % filas -> % planos, % piezas -> % globos', filas, planos, piezas_json, globos;
  END IF;
END $$;

DROP TABLE "_coordenadas";
DROP TABLE "_despieces";

-- DropForeignKey
ALTER TABLE "DespieceCoordenadas" DROP CONSTRAINT "DespieceCoordenadas_modeloId_fkey";

-- DropTable
DROP TABLE "DespieceCoordenadas";
