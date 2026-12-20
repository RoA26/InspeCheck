-- Fase 3: hoja de vida generalizada por tipo de equipo.
-- 1. Crea plantillas (secciones, ítems, campos, fallas) y registros con fecha.
-- 2. Crea la plantilla "Cañón de aire" idéntica a la hoja de vida fija anterior.
-- 3. Convierte cada fila de HojaVidaEquipo en un HojaVidaRegistro con sus valores.
-- 4. Verifica los conteos y solo entonces elimina HojaVidaEquipo.

-- CreateTable
CREATE TABLE "HojaVidaPlantilla" (
    "id" SERIAL NOT NULL,
    "tipoEquipoId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HojaVidaPlantilla_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HojaVidaSeccion" (
    "id" SERIAL NOT NULL,
    "plantillaId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "HojaVidaSeccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HojaVidaItem" (
    "id" SERIAL NOT NULL,
    "seccionId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "criterio" TEXT,
    "metodo" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "HojaVidaItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HojaVidaCampo" (
    "id" SERIAL NOT NULL,
    "plantillaId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "unidad" TEXT,
    "tipo" TEXT NOT NULL DEFAULT 'numero',
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "HojaVidaCampo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HojaVidaFalla" (
    "id" SERIAL NOT NULL,
    "plantillaId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "HojaVidaFalla_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HojaVidaRegistro" (
    "id" SERIAL NOT NULL,
    "equipoId" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hrsOperacion" INTEGER,
    "inspector" TEXT,
    "turno" TEXT,
    "planta" TEXT,
    "codigoEquipo" TEXT,
    "modelo" TEXT,
    "ubicacion" TEXT,
    "observaciones" TEXT,
    "tecnico" TEXT,
    "firma" TEXT,
    "hora" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HojaVidaRegistro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HojaVidaRegistroItem" (
    "registroId" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,
    "estado" "Estado",
    "observacion" TEXT,

    CONSTRAINT "HojaVidaRegistroItem_pkey" PRIMARY KEY ("registroId","itemId")
);

-- CreateTable
CREATE TABLE "HojaVidaRegistroCampo" (
    "registroId" INTEGER NOT NULL,
    "campoId" INTEGER NOT NULL,
    "valor" TEXT NOT NULL,

    CONSTRAINT "HojaVidaRegistroCampo_pkey" PRIMARY KEY ("registroId","campoId")
);

-- CreateTable
CREATE TABLE "HojaVidaRegistroFalla" (
    "registroId" INTEGER NOT NULL,
    "fallaId" INTEGER NOT NULL,

    CONSTRAINT "HojaVidaRegistroFalla_pkey" PRIMARY KEY ("registroId","fallaId")
);

-- CreateIndex
CREATE UNIQUE INDEX "HojaVidaPlantilla_tipoEquipoId_key" ON "HojaVidaPlantilla"("tipoEquipoId");

-- CreateIndex
CREATE INDEX "HojaVidaRegistro_equipoId_fecha_idx" ON "HojaVidaRegistro"("equipoId", "fecha");

-- AddForeignKey
ALTER TABLE "HojaVidaPlantilla" ADD CONSTRAINT "HojaVidaPlantilla_tipoEquipoId_fkey" FOREIGN KEY ("tipoEquipoId") REFERENCES "TipoEquipo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaSeccion" ADD CONSTRAINT "HojaVidaSeccion_plantillaId_fkey" FOREIGN KEY ("plantillaId") REFERENCES "HojaVidaPlantilla"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaItem" ADD CONSTRAINT "HojaVidaItem_seccionId_fkey" FOREIGN KEY ("seccionId") REFERENCES "HojaVidaSeccion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaCampo" ADD CONSTRAINT "HojaVidaCampo_plantillaId_fkey" FOREIGN KEY ("plantillaId") REFERENCES "HojaVidaPlantilla"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaFalla" ADD CONSTRAINT "HojaVidaFalla_plantillaId_fkey" FOREIGN KEY ("plantillaId") REFERENCES "HojaVidaPlantilla"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaRegistro" ADD CONSTRAINT "HojaVidaRegistro_equipoId_fkey" FOREIGN KEY ("equipoId") REFERENCES "Equipo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaRegistroItem" ADD CONSTRAINT "HojaVidaRegistroItem_registroId_fkey" FOREIGN KEY ("registroId") REFERENCES "HojaVidaRegistro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaRegistroItem" ADD CONSTRAINT "HojaVidaRegistroItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "HojaVidaItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaRegistroCampo" ADD CONSTRAINT "HojaVidaRegistroCampo_registroId_fkey" FOREIGN KEY ("registroId") REFERENCES "HojaVidaRegistro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaRegistroCampo" ADD CONSTRAINT "HojaVidaRegistroCampo_campoId_fkey" FOREIGN KEY ("campoId") REFERENCES "HojaVidaCampo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaRegistroFalla" ADD CONSTRAINT "HojaVidaRegistroFalla_registroId_fkey" FOREIGN KEY ("registroId") REFERENCES "HojaVidaRegistro"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HojaVidaRegistroFalla" ADD CONSTRAINT "HojaVidaRegistroFalla_fallaId_fkey" FOREIGN KEY ("fallaId") REFERENCES "HojaVidaFalla"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------- Plantilla de cañón de aire ----------
-- Para el tipo "Cañón de aire" y para cualquier tipo que tenga hojas de vida que convertir
INSERT INTO "HojaVidaPlantilla" ("tipoEquipoId", "updatedAt")
SELECT t."id", CURRENT_TIMESTAMP
FROM "TipoEquipo" t
WHERE t."nombre" = 'Cañón de aire'
   OR t."id" IN (SELECT e."tipoEquipoId" FROM "HojaVidaEquipo" h JOIN "Equipo" e ON e."id" = h."equipoId");

INSERT INTO "HojaVidaSeccion" ("plantillaId", "codigo", "nombre", "orden") SELECT "id", 'A', 'Cámara de disparo (tanque) y válvula de llenado', 1 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaSeccion" ("plantillaId", "codigo", "nombre", "orden") SELECT "id", 'B', 'Mecanismo de accionamiento (pistón y sellos)', 2 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaSeccion" ("plantillaId", "codigo", "nombre", "orden") SELECT "id", 'C', 'Sistema de pilotaje (solenoide, purga y escape)', 3 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaSeccion" ("plantillaId", "codigo", "nombre", "orden") SELECT "id", 'D', 'Temporización y secuencia de disparos', 4 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'A1', 'Fugas neumáticas en conexiones o tanque', 'Sin burbujas en conexiones con jabón, sin sonido de fuga audible', 'Sonido/Táctil', 1 FROM "HojaVidaSeccion" WHERE "codigo" = 'A';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'A2', 'Estado físico del tanque receptor', 'Sin corrosión severa, abolladuras o grietas estructurales', 'Visual', 2 FROM "HojaVidaSeccion" WHERE "codigo" = 'A';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'A3', 'Fijación y soportes del tanque', 'Pernos de anclaje apretados. Tanque sin movimiento físico', 'Llaves/Manual', 3 FROM "HojaVidaSeccion" WHERE "codigo" = 'A';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'A4', 'Limpieza de válvula check / filtro', 'Sin obstrucciones de agua, aceite o partículas sólidas', 'Manual', 4 FROM "HojaVidaSeccion" WHERE "codigo" = 'A';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'A5', 'Presión de alimentación neumática', 'Rango según placa (normalmente 80-100 PSI)', 'Manómetro', 5 FROM "HojaVidaSeccion" WHERE "codigo" = 'A';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'A6', 'Funcionamiento de purga manual de condensado', 'Drenar agua acumulada. Válvula cierra herméticamente', 'Manual', 6 FROM "HojaVidaSeccion" WHERE "codigo" = 'A';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'B1', 'Recorrido libre del pistón interno', 'Desplazamiento suave sin atoramientos ni ruidos metálicos', 'Manual/Oído', 1 FROM "HojaVidaSeccion" WHERE "codigo" = 'B';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'B2', 'Estado físico del resorte de retorno', 'Resorte entero, sin fracturas ni pérdida notable de tensión', 'Visual', 2 FROM "HojaVidaSeccion" WHERE "codigo" = 'B';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'B3', 'Inspección de sello de pistón (O-ring/quadring)', 'Sello flexible, sin cortes, desgaste irregular o grietas', 'Táctil/Visual', 3 FROM "HojaVidaSeccion" WHERE "codigo" = 'B';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'B4', 'Inspección de asiento de sello (poliuretano)', 'Asiento plano, sin marcas de impacto profundo o deformación', 'Visual', 4 FROM "HojaVidaSeccion" WHERE "codigo" = 'B';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'B5', 'Lubricación de cilindro y pistón', 'Película ligera de grasa base silicón/neumática. Sin exceso', 'Táctil', 5 FROM "HojaVidaSeccion" WHERE "codigo" = 'B';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'B6', 'Estado de guías de teflón/bandas de desgaste', 'Guías completas, sin rebabas ni incrustaciones de partículas', 'Visual', 6 FROM "HojaVidaSeccion" WHERE "codigo" = 'B';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'C1', 'Funcionamiento eléctrico de bobina solenoide', 'Se energiza correctamente, zumbido normal, sin sobrecalentamiento', 'Multímetro', 1 FROM "HojaVidaSeccion" WHERE "codigo" = 'C';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'C2', 'Estado físico del cableado y conector DIN', 'Aislamiento sano, prensaestopas apretado, conector seco', 'Visual', 2 FROM "HojaVidaSeccion" WHERE "codigo" = 'C';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'C3', 'Fugas de aire en válvula piloto/solenoide', 'Sin fugas en reposo ni en accionamiento', 'Oído/Jabón', 3 FROM "HojaVidaSeccion" WHERE "codigo" = 'C';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'C4', 'Velocidad de escape rápido (válvula QRV)', 'Descompresión instantánea al cortar señal piloto', 'Oído', 4 FROM "HojaVidaSeccion" WHERE "codigo" = 'C';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'C5', 'Estado del diafragma de escape rápido', 'Sin perforaciones, flexible, asiento limpio de grasa dura', 'Visual/Táctil', 5 FROM "HojaVidaSeccion" WHERE "codigo" = 'C';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'C6', 'Estado del silenciador de escape', 'Limpio, no tapado por polvo/aceite, hilos de rosca sanos', 'Visual', 6 FROM "HojaVidaSeccion" WHERE "codigo" = 'C';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'C7', 'Verificación del botón de accionamiento manual', 'Permite activar piloto mecánicamente. Retorna solo', 'Manual', 7 FROM "HojaVidaSeccion" WHERE "codigo" = 'C';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'C8', 'Limpieza de orificio de purga o venteo', 'Libre de suciedad, nidos de insectos o grasa acumulada', 'Aguja/Visual', 8 FROM "HojaVidaSeccion" WHERE "codigo" = 'C';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'D1', 'Secuencia de disparo en PLC/temporizador', 'Orden de cañones correcto. Sin cañones saltados o fuera de secuencia', 'HMI/PLC', 1 FROM "HojaVidaSeccion" WHERE "codigo" = 'D';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'D2', 'Tiempo del pulso de apertura del solenoide', '0.20–0.35 seg según modelo. Anotar valor real en observaciones', 'HMI', 2 FROM "HojaVidaSeccion" WHERE "codigo" = 'D';
INSERT INTO "HojaVidaItem" ("seccionId", "codigo", "nombre", "criterio", "metodo", "orden") SELECT "id", 'D3', 'Intervalo mínimo entre disparos', '≥ tiempo de llenado del tanque. Sin disparos con tanque parcial', 'HMI', 3 FROM "HojaVidaSeccion" WHERE "codigo" = 'D';
INSERT INTO "HojaVidaCampo" ("plantillaId", "nombre", "unidad", "tipo", "orden") SELECT "id", 'Presión SET', 'PSI', 'numero', 1 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaCampo" ("plantillaId", "nombre", "unidad", "tipo", "orden") SELECT "id", 'Presión real', 'PSI', 'numero', 2 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaCampo" ("plantillaId", "nombre", "unidad", "tipo", "orden") SELECT "id", 'Tiempo de llenado', 's', 'numero', 3 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaCampo" ("plantillaId", "nombre", "unidad", "tipo", "orden") SELECT "id", 'Temperatura ambiente', '°C', 'numero', 4 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaFalla" ("plantillaId", "nombre", "orden") SELECT "id", 'Disparo débil o sin disparo', 1 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaFalla" ("plantillaId", "nombre", "orden") SELECT "id", 'Presión fuera de rango', 2 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaFalla" ("plantillaId", "nombre", "orden") SELECT "id", 'Fugas neumáticas', 3 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaFalla" ("plantillaId", "nombre", "orden") SELECT "id", 'Tiempo de llenado excesivo', 4 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaFalla" ("plantillaId", "nombre", "orden") SELECT "id", 'Solenoide sin respuesta', 5 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaFalla" ("plantillaId", "nombre", "orden") SELECT "id", 'Tornillos sueltos', 6 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaFalla" ("plantillaId", "nombre", "orden") SELECT "id", 'Manómetro ausente o dañado', 7 FROM "HojaVidaPlantilla";
INSERT INTO "HojaVidaFalla" ("plantillaId", "nombre", "orden") SELECT "id", 'Silenciador faltante o dañado', 8 FROM "HojaVidaPlantilla";

-- ---------- Conversión de HojaVidaEquipo (una fila por equipo) a registros ----------
INSERT INTO "HojaVidaRegistro" ("equipoId", "fecha", "hrsOperacion", "inspector", "turno", "planta",
  "codigoEquipo", "modelo", "ubicacion", "observaciones", "tecnico", "firma", "hora", "createdAt", "updatedAt")
SELECT h."equipoId", COALESCE(h."fecha", CURRENT_TIMESTAMP), h."hrsOperacion", h."inspector", h."turno", h."planta",
  h."codigoEquipo", h."modelo", h."ubicacion", h."observaciones", h."tecnico", h."firma", h."hora",
  COALESCE(h."fecha", CURRENT_TIMESTAMP), CURRENT_TIMESTAMP
FROM "HojaVidaEquipo" h;

INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."a1Estado", h."a1Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'A1' WHERE h."a1Estado" IS NOT NULL OR h."a1Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."a2Estado", h."a2Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'A2' WHERE h."a2Estado" IS NOT NULL OR h."a2Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."a3Estado", h."a3Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'A3' WHERE h."a3Estado" IS NOT NULL OR h."a3Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."a4Estado", h."a4Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'A4' WHERE h."a4Estado" IS NOT NULL OR h."a4Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."a5Estado", h."a5Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'A5' WHERE h."a5Estado" IS NOT NULL OR h."a5Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."a6Estado", h."a6Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'A6' WHERE h."a6Estado" IS NOT NULL OR h."a6Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."b1Estado", h."b1Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'B1' WHERE h."b1Estado" IS NOT NULL OR h."b1Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."b2Estado", h."b2Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'B2' WHERE h."b2Estado" IS NOT NULL OR h."b2Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."b3Estado", h."b3Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'B3' WHERE h."b3Estado" IS NOT NULL OR h."b3Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."b4Estado", h."b4Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'B4' WHERE h."b4Estado" IS NOT NULL OR h."b4Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."b5Estado", h."b5Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'B5' WHERE h."b5Estado" IS NOT NULL OR h."b5Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."b6Estado", h."b6Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'B6' WHERE h."b6Estado" IS NOT NULL OR h."b6Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."c1Estado", h."c1Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'C1' WHERE h."c1Estado" IS NOT NULL OR h."c1Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."c2Estado", h."c2Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'C2' WHERE h."c2Estado" IS NOT NULL OR h."c2Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."c3Estado", h."c3Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'C3' WHERE h."c3Estado" IS NOT NULL OR h."c3Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."c4Estado", h."c4Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'C4' WHERE h."c4Estado" IS NOT NULL OR h."c4Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."c5Estado", h."c5Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'C5' WHERE h."c5Estado" IS NOT NULL OR h."c5Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."c6Estado", h."c6Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'C6' WHERE h."c6Estado" IS NOT NULL OR h."c6Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."c7Estado", h."c7Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'C7' WHERE h."c7Estado" IS NOT NULL OR h."c7Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."c8Estado", h."c8Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'C8' WHERE h."c8Estado" IS NOT NULL OR h."c8Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."d1Estado", h."d1Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'D1' WHERE h."d1Estado" IS NOT NULL OR h."d1Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."d2Estado", h."d2Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'D2' WHERE h."d2Estado" IS NOT NULL OR h."d2Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroItem" ("registroId", "itemId", "estado", "observacion") SELECT r."id", i."id", h."d3Estado", h."d3Observacion" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaSeccion" s ON s."plantillaId" = p."id" JOIN "HojaVidaItem" i ON i."seccionId" = s."id" AND i."codigo" = 'D3' WHERE h."d3Estado" IS NOT NULL OR h."d3Observacion" IS NOT NULL;
INSERT INTO "HojaVidaRegistroCampo" ("registroId", "campoId", "valor") SELECT r."id", c."id", h."presionSET"::text FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaCampo" c ON c."plantillaId" = p."id" AND c."nombre" = 'Presión SET' WHERE h."presionSET" IS NOT NULL;
INSERT INTO "HojaVidaRegistroCampo" ("registroId", "campoId", "valor") SELECT r."id", c."id", h."presionREAL"::text FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaCampo" c ON c."plantillaId" = p."id" AND c."nombre" = 'Presión real' WHERE h."presionREAL" IS NOT NULL;
INSERT INTO "HojaVidaRegistroCampo" ("registroId", "campoId", "valor") SELECT r."id", c."id", h."tiempoLlenado"::text FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaCampo" c ON c."plantillaId" = p."id" AND c."nombre" = 'Tiempo de llenado' WHERE h."tiempoLlenado" IS NOT NULL;
INSERT INTO "HojaVidaRegistroCampo" ("registroId", "campoId", "valor") SELECT r."id", c."id", h."temperaturaAmb"::text FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaCampo" c ON c."plantillaId" = p."id" AND c."nombre" = 'Temperatura ambiente' WHERE h."temperaturaAmb" IS NOT NULL;
INSERT INTO "HojaVidaRegistroFalla" ("registroId", "fallaId") SELECT r."id", f."id" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaFalla" f ON f."plantillaId" = p."id" AND f."nombre" = 'Disparo débil o sin disparo' WHERE h."disparoDebil" = true;
INSERT INTO "HojaVidaRegistroFalla" ("registroId", "fallaId") SELECT r."id", f."id" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaFalla" f ON f."plantillaId" = p."id" AND f."nombre" = 'Presión fuera de rango' WHERE h."presionFueraRango" = true;
INSERT INTO "HojaVidaRegistroFalla" ("registroId", "fallaId") SELECT r."id", f."id" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaFalla" f ON f."plantillaId" = p."id" AND f."nombre" = 'Fugas neumáticas' WHERE h."fugasNeumaticas" = true;
INSERT INTO "HojaVidaRegistroFalla" ("registroId", "fallaId") SELECT r."id", f."id" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaFalla" f ON f."plantillaId" = p."id" AND f."nombre" = 'Tiempo de llenado excesivo' WHERE h."tiempoLlenadoExcesivo" = true;
INSERT INTO "HojaVidaRegistroFalla" ("registroId", "fallaId") SELECT r."id", f."id" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaFalla" f ON f."plantillaId" = p."id" AND f."nombre" = 'Solenoide sin respuesta' WHERE h."solenoideSinRespuesta" = true;
INSERT INTO "HojaVidaRegistroFalla" ("registroId", "fallaId") SELECT r."id", f."id" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaFalla" f ON f."plantillaId" = p."id" AND f."nombre" = 'Tornillos sueltos' WHERE h."tornillosSueltos" = true;
INSERT INTO "HojaVidaRegistroFalla" ("registroId", "fallaId") SELECT r."id", f."id" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaFalla" f ON f."plantillaId" = p."id" AND f."nombre" = 'Manómetro ausente o dañado' WHERE h."manometroDañado" = true;
INSERT INTO "HojaVidaRegistroFalla" ("registroId", "fallaId") SELECT r."id", f."id" FROM "HojaVidaEquipo" h JOIN "HojaVidaRegistro" r ON r."equipoId" = h."equipoId" JOIN "Equipo" e ON e."id" = h."equipoId" JOIN "HojaVidaPlantilla" p ON p."tipoEquipoId" = e."tipoEquipoId" JOIN "HojaVidaFalla" f ON f."plantillaId" = p."id" AND f."nombre" = 'Silenciador faltante o dañado' WHERE h."silenciadorDañado" = true;

DO $$
DECLARE
  hojas bigint; registros bigint;
  items_antes bigint; items_despues bigint;
  campos_antes bigint; campos_despues bigint;
  fallas_antes bigint; fallas_despues bigint;
BEGIN
  SELECT count(*) INTO hojas FROM "HojaVidaEquipo";
  SELECT count(*) INTO registros FROM "HojaVidaRegistro";
  SELECT COALESCE(sum((CASE WHEN "a1Estado" IS NOT NULL OR "a1Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "a2Estado" IS NOT NULL OR "a2Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "a3Estado" IS NOT NULL OR "a3Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "a4Estado" IS NOT NULL OR "a4Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "a5Estado" IS NOT NULL OR "a5Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "a6Estado" IS NOT NULL OR "a6Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "b1Estado" IS NOT NULL OR "b1Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "b2Estado" IS NOT NULL OR "b2Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "b3Estado" IS NOT NULL OR "b3Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "b4Estado" IS NOT NULL OR "b4Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "b5Estado" IS NOT NULL OR "b5Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "b6Estado" IS NOT NULL OR "b6Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "c1Estado" IS NOT NULL OR "c1Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "c2Estado" IS NOT NULL OR "c2Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "c3Estado" IS NOT NULL OR "c3Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "c4Estado" IS NOT NULL OR "c4Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "c5Estado" IS NOT NULL OR "c5Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "c6Estado" IS NOT NULL OR "c6Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "c7Estado" IS NOT NULL OR "c7Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "c8Estado" IS NOT NULL OR "c8Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "d1Estado" IS NOT NULL OR "d1Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "d2Estado" IS NOT NULL OR "d2Observacion" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "d3Estado" IS NOT NULL OR "d3Observacion" IS NOT NULL THEN 1 ELSE 0 END)), 0) INTO items_antes FROM "HojaVidaEquipo";
  SELECT count(*) INTO items_despues FROM "HojaVidaRegistroItem";
  SELECT COALESCE(sum((CASE WHEN "presionSET" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "presionREAL" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "tiempoLlenado" IS NOT NULL THEN 1 ELSE 0 END) + (CASE WHEN "temperaturaAmb" IS NOT NULL THEN 1 ELSE 0 END)), 0) INTO campos_antes FROM "HojaVidaEquipo";
  SELECT count(*) INTO campos_despues FROM "HojaVidaRegistroCampo";
  SELECT COALESCE(sum((CASE WHEN "disparoDebil" = true THEN 1 ELSE 0 END) + (CASE WHEN "presionFueraRango" = true THEN 1 ELSE 0 END) + (CASE WHEN "fugasNeumaticas" = true THEN 1 ELSE 0 END) + (CASE WHEN "tiempoLlenadoExcesivo" = true THEN 1 ELSE 0 END) + (CASE WHEN "solenoideSinRespuesta" = true THEN 1 ELSE 0 END) + (CASE WHEN "tornillosSueltos" = true THEN 1 ELSE 0 END) + (CASE WHEN "manometroDañado" = true THEN 1 ELSE 0 END) + (CASE WHEN "silenciadorDañado" = true THEN 1 ELSE 0 END)), 0) INTO fallas_antes FROM "HojaVidaEquipo";
  SELECT count(*) INTO fallas_despues FROM "HojaVidaRegistroFalla";
  IF hojas <> registros OR items_antes <> items_despues OR campos_antes <> campos_despues OR fallas_antes <> fallas_despues THEN
    RAISE EXCEPTION 'Conversión de hoja de vida incompleta: hojas %/% ítems %/% campos %/% fallas %/%',
      hojas, registros, items_antes, items_despues, campos_antes, campos_despues, fallas_antes, fallas_despues;
  END IF;
END $$;

-- ---------- La tabla anterior ya está convertida ----------
DROP TABLE "HojaVidaEquipo";
