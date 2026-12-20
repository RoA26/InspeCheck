-- Fase 3 (3/3): el despiece se asocia al modelo.
-- "canonId" nunca fue un id de cañón sino la clave del diagrama ("destroyer", "xhv").

ALTER TABLE "DespieceCoordenadas" RENAME COLUMN "canonId" TO "clave";
ALTER TABLE "DespieceCoordenadas" ADD COLUMN "modeloId" INTEGER;

UPDATE "DespieceCoordenadas" d
SET "modeloId" = m."id"
FROM "Modelos" m
WHERE (lower(d."clave") = 'destroyer' AND m."nombre" = 'DESTROY')
   OR (lower(d."clave") = 'xhv' AND m."nombre" = 'XHV');

-- AddForeignKey
ALTER TABLE "DespieceCoordenadas" ADD CONSTRAINT "DespieceCoordenadas_modeloId_fkey" FOREIGN KEY ("modeloId") REFERENCES "Modelos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
