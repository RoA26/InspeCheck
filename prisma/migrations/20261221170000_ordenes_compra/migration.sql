-- Fase 6: códigos de piezas por cliente/proveedor y órdenes de compra.
-- Solo agrega tablas y tipos: no toca filas existentes.


-- CreateEnum
CREATE TYPE "TipoCatalogoCodigos" AS ENUM ('CLIENTE', 'PROVEEDOR');

-- CreateEnum
CREATE TYPE "EstadoCodigo" AS ENUM ('CONFIRMADO', 'REVISAR', 'DUDOSO');

-- CreateEnum
CREATE TYPE "EstadoOrdenCompra" AS ENUM ('BORRADOR', 'EMITIDA', 'ANULADA');

-- CreateTable
CREATE TABLE "CatalogoCodigos" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" "TipoCatalogoCodigos" NOT NULL,
    "descripcion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CatalogoCodigos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PiezaCodigo" (
    "id" SERIAL NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "catalogoId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "estado" "EstadoCodigo" NOT NULL DEFAULT 'REVISAR',
    "nota" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PiezaCodigo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrdenCompra" (
    "id" SERIAL NOT NULL,
    "numero" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "secuencia" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "estado" "EstadoOrdenCompra" NOT NULL DEFAULT 'BORRADOR',
    "catalogoClienteId" INTEGER NOT NULL,
    "ubicacionId" INTEGER,
    "jornadaId" INTEGER,
    "creadaPorId" INTEGER NOT NULL,
    "observacion" TEXT,
    "emitidaAt" TIMESTAMP(3),
    "emitidaPorId" INTEGER,
    "anuladaAt" TIMESTAMP(3),
    "anuladaPorId" INTEGER,
    "motivoAnulacion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrdenCompra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrdenCompraLinea" (
    "id" SERIAL NOT NULL,
    "ordenId" INTEGER NOT NULL,
    "piezaId" INTEGER NOT NULL,
    "posicion" INTEGER NOT NULL DEFAULT 0,
    "cantidad" INTEGER NOT NULL,
    "observacion" TEXT,
    "nombrePieza" TEXT,
    "modeloNombre" TEXT,
    "itemNumero" INTEGER,
    "skuPoliway" TEXT,
    "codigoCliente" TEXT,
    "estadoCodigo" "EstadoCodigo",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrdenCompraLinea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CatalogoCodigos_nombre_key" ON "CatalogoCodigos"("nombre");

-- CreateIndex
CREATE INDEX "PiezaCodigo_piezaId_idx" ON "PiezaCodigo"("piezaId");

-- CreateIndex
CREATE INDEX "PiezaCodigo_catalogoId_codigo_idx" ON "PiezaCodigo"("catalogoId", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "PiezaCodigo_catalogoId_piezaId_key" ON "PiezaCodigo"("catalogoId", "piezaId");

-- CreateIndex
CREATE UNIQUE INDEX "OrdenCompra_numero_key" ON "OrdenCompra"("numero");

-- CreateIndex
CREATE INDEX "OrdenCompra_estado_fecha_idx" ON "OrdenCompra"("estado", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "OrdenCompra_anio_secuencia_key" ON "OrdenCompra"("anio", "secuencia");

-- CreateIndex
CREATE INDEX "OrdenCompraLinea_piezaId_idx" ON "OrdenCompraLinea"("piezaId");

-- CreateIndex
CREATE UNIQUE INDEX "OrdenCompraLinea_ordenId_piezaId_key" ON "OrdenCompraLinea"("ordenId", "piezaId");

-- AddForeignKey
ALTER TABLE "PiezaCodigo" ADD CONSTRAINT "PiezaCodigo_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Piezas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PiezaCodigo" ADD CONSTRAINT "PiezaCodigo_catalogoId_fkey" FOREIGN KEY ("catalogoId") REFERENCES "CatalogoCodigos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdenCompra" ADD CONSTRAINT "OrdenCompra_catalogoClienteId_fkey" FOREIGN KEY ("catalogoClienteId") REFERENCES "CatalogoCodigos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdenCompra" ADD CONSTRAINT "OrdenCompra_ubicacionId_fkey" FOREIGN KEY ("ubicacionId") REFERENCES "Ubicaciones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdenCompra" ADD CONSTRAINT "OrdenCompra_jornadaId_fkey" FOREIGN KEY ("jornadaId") REFERENCES "JornadasInspeccion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdenCompra" ADD CONSTRAINT "OrdenCompra_creadaPorId_fkey" FOREIGN KEY ("creadaPorId") REFERENCES "Usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdenCompra" ADD CONSTRAINT "OrdenCompra_emitidaPorId_fkey" FOREIGN KEY ("emitidaPorId") REFERENCES "Usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdenCompra" ADD CONSTRAINT "OrdenCompra_anuladaPorId_fkey" FOREIGN KEY ("anuladaPorId") REFERENCES "Usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdenCompraLinea" ADD CONSTRAINT "OrdenCompraLinea_ordenId_fkey" FOREIGN KEY ("ordenId") REFERENCES "OrdenCompra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdenCompraLinea" ADD CONSTRAINT "OrdenCompraLinea_piezaId_fkey" FOREIGN KEY ("piezaId") REFERENCES "Piezas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Cantidades positivas y códigos no vacíos
ALTER TABLE "OrdenCompraLinea" ADD CONSTRAINT "OrdenCompraLinea_cantidad_check" CHECK ("cantidad" > 0);
ALTER TABLE "PiezaCodigo" ADD CONSTRAINT "PiezaCodigo_codigo_check" CHECK (btrim("codigo") <> '');
