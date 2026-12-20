-- CreateEnum
CREATE TYPE "Estado" AS ENUM ('OK', 'FALLA', 'NA');

-- CreateTable
CREATE TABLE "HojaVidaCanon" (
    "id" SERIAL NOT NULL,
    "canonId" INTEGER NOT NULL,
    "planta" TEXT,
    "fecha" TIMESTAMP(3),
    "hrsOperacion" INTEGER,
    "inspector" TEXT,
    "codigoCanon" TEXT NOT NULL,
    "modelo" TEXT,
    "ubicacion" TEXT,
    "turno" TEXT,
    "presionSET" DOUBLE PRECISION,
    "presionREAL" DOUBLE PRECISION,
    "tiempoLlenado" INTEGER,
    "temperaturaAmb" DOUBLE PRECISION,
    "a1Estado" "Estado",
    "a1Observacion" TEXT,
    "a2Estado" "Estado",
    "a2Observacion" TEXT,
    "a3Estado" "Estado",
    "a3Observacion" TEXT,
    "a4Estado" "Estado",
    "a4Observacion" TEXT,
    "a5Estado" "Estado",
    "a5Observacion" TEXT,
    "a6Estado" "Estado",
    "a6Observacion" TEXT,
    "b1Estado" "Estado",
    "b1Observacion" TEXT,
    "b2Estado" "Estado",
    "b2Observacion" TEXT,
    "b3Estado" "Estado",
    "b3Observacion" TEXT,
    "b4Estado" "Estado",
    "b4Observacion" TEXT,
    "b5Estado" "Estado",
    "b5Observacion" TEXT,
    "b6Estado" "Estado",
    "b6Observacion" TEXT,
    "c1Estado" "Estado",
    "c1Observacion" TEXT,
    "c2Estado" "Estado",
    "c2Observacion" TEXT,
    "c3Estado" "Estado",
    "c3Observacion" TEXT,
    "c4Estado" "Estado",
    "c4Observacion" TEXT,
    "c5Estado" "Estado",
    "c5Observacion" TEXT,
    "c6Estado" "Estado",
    "c6Observacion" TEXT,
    "c7Estado" "Estado",
    "c7Observacion" TEXT,
    "c8Estado" "Estado",
    "c8Observacion" TEXT,
    "d1Estado" "Estado",
    "d1Observacion" TEXT,
    "d2Estado" "Estado",
    "d2Observacion" TEXT,
    "d3Estado" "Estado",
    "d3Observacion" TEXT,
    "disparoDebil" BOOLEAN,
    "presionFueraRango" BOOLEAN,
    "fugasNeumaticas" BOOLEAN,
    "tiempoLlenadoExcesivo" BOOLEAN,
    "solenoideSinRespuesta" BOOLEAN,
    "tornillosSueltos" BOOLEAN,
    "manometroDañado" BOOLEAN,
    "silenciadorDañado" BOOLEAN,
    "observaciones" TEXT,
    "tecnico" TEXT,
    "firma" TEXT,
    "hora" TIMESTAMP(3),

    CONSTRAINT "HojaVidaCanon_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HojaVidaCanon_canonId_key" ON "HojaVidaCanon"("canonId");

-- CreateIndex
CREATE UNIQUE INDEX "HojaVidaCanon_codigoCanon_key" ON "HojaVidaCanon"("codigoCanon");

-- AddForeignKey
ALTER TABLE "HojaVidaCanon" ADD CONSTRAINT "HojaVidaCanon_canonId_fkey" FOREIGN KEY ("canonId") REFERENCES "Canones"("id") ON DELETE CASCADE ON UPDATE CASCADE;
