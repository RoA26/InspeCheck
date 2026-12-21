-- En una base nueva, la migración 20261220180000 crea el tipo "Cañón de aire"
-- aunque no haya equipos que asignarle. Si quedó vacío (sin modelos ni
-- equipos) se elimina, junto con su plantilla de hoja de vida, para que la
-- semilla cree el tipo genérico. En bases con datos no cambia nada.
DELETE FROM "TipoEquipo" t
WHERE t."nombre" = 'Cañón de aire'
  AND NOT EXISTS (SELECT 1 FROM "Modelos" m WHERE m."tipoEquipoId" = t."id")
  AND NOT EXISTS (SELECT 1 FROM "Equipo" e WHERE e."tipoEquipoId" = t."id");
