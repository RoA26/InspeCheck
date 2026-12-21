import sharp from "sharp";
import prisma from "@/lib/prisma";
import { crearCola } from "@/lib/cola";
import { leerArchivo } from "@/lib/almacenamiento";
import { ETIQUETA_ESTADO, SIN_CODIGO, requiereAviso, type EstadoCodigo } from "@/lib/codigos";
import { fechaCorta, nombreArchivo } from "@/lib/excel/estilos";
import { INSPECCION_VALIDA } from "@/lib/jornadas";
import { logosParaDocumentos } from "@/lib/logos";
import { esFalla } from "@/lib/respuestas";
import { COLOR_PDF, DocumentoPdf, type Columna, type Etiqueta, type Fila } from "@/lib/pdf/documento";

/**
 * Fichas PDF.
 * - De modelo: logos, datos del modelo, tabla de todas sus piezas (cantidad,
 *   SKU Poliway, códigos de cada catálogo de cliente, con los dudosos y por
 *   revisar marcados) y cada plano a página completa con sus marcadores.
 * - De equipo: lo mismo más los datos del equipo, las piezas en falla en
 *   rojo, las últimas 10 inspecciones con fallas y los últimos 10
 *   mantenimientos.
 */

export class ErrorFicha extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const ULTIMAS = 10;

// Una ficha a la vez (rasterizar planos pide memoria; el VPS tiene 1 GB)
const enCola = crearCola(4, "Se están generando otras fichas; inténtalo de nuevo en un momento");
// Sin caché de libvips: cada ficha suelta la memoria de sus planos al terminar
sharp.cache(false);
// Lado máximo del plano rasterizado: nítido impreso en A4 sin pesar de más
const PLANO_MAX_PX = 2000;

const ETIQUETA_CODIGO: Record<"REVISAR" | "DUDOSO", Etiqueta> = {
  DUDOSO: { texto: ETIQUETA_ESTADO.DUDOSO.toUpperCase(), color: COLOR_PDF.aviso, fondo: COLOR_PDF.avisoFondo },
  REVISAR: { texto: ETIQUETA_ESTADO.REVISAR.toUpperCase(), color: COLOR_PDF.suave, fondo: "#e5e7eb" },
};
const ETIQUETA_FALLA: Etiqueta = { texto: "EN FALLA", color: "#ffffff", fondo: COLOR_PDF.fallaMarcador };

const ACCION: Record<string, string> = {
  cambio: "Cambio",
  reparacion: "Reparación",
  limpieza: "Limpieza",
  ajuste: "Ajuste",
  revision: "Revisión",
};

// ------------------------------------------------------------------ datos

async function cargarModelo(modeloId: number) {
  const modelo = await prisma.modelos.findUnique({
    where: { id: modeloId },
    include: {
      tipoEquipo: { select: { nombre: true } },
      piezas: {
        where: { activo: true },
        include: { codigos: { select: { catalogoId: true, codigo: true, estado: true } } },
      },
      despieces: {
        orderBy: [{ orden: "asc" }, { id: "asc" }],
        include: { marcadores: { select: { piezaId: true, x: true, y: true } } },
      },
      _count: { select: { equipos: true } },
    },
  });
  if (!modelo) throw new ErrorFicha(404, "El modelo no existe");
  const catalogos = await prisma.catalogoCodigos.findMany({
    where: { tipo: "CLIENTE", activo: true },
    orderBy: [{ nombre: "asc" }],
    select: { id: true, nombre: true },
  });
  // Piezas por número del despiece (sin número al final) y nombre
  const piezas = [...modelo.piezas].sort(
    (a, b) => (a.itemNumero ?? 1e9) - (b.itemNumero ?? 1e9) || a.nombre.localeCompare(b.nombre, "es"),
  );
  return { modelo, piezas, catalogos: catalogos.slice(0, 3) };
}

type DatosModelo = Awaited<ReturnType<typeof cargarModelo>>;
type PiezaModelo = DatosModelo["piezas"][number];

/** Veces que la pieza aparece marcada en los planos del modelo (1 si no está marcada). */
function cantidades(datos: DatosModelo) {
  const n = new Map<number, number>();
  for (const plano of datos.modelo.despieces) {
    for (const m of plano.marcadores) n.set(m.piezaId, (n.get(m.piezaId) ?? 0) + 1);
  }
  return (piezaId: number) => Math.max(1, n.get(piezaId) ?? 0);
}

const numero = (p: { itemNumero: number | null }) => (p.itemNumero != null ? String(p.itemNumero) : "—");

async function planoRasterizado(archivo: string): Promise<{ png: Buffer; ancho: number; alto: number } | null> {
  const original = await leerArchivo(archivo);
  if (!original) return null;
  try {
    const { data, info } = await sharp(original, { density: 150, limitInputPixels: 80_000_000 })
      .flatten({ background: "#ffffff" })
      .resize({ width: PLANO_MAX_PX, height: PLANO_MAX_PX, fit: "inside", withoutEnlargement: true })
      // JPEG: pdfkit lo inserta tal cual, sin descomprimirlo en memoria como a un PNG
      .jpeg({ quality: 88, chromaSubsampling: "4:4:4" })
      .toBuffer({ resolveWithObject: true });
    return { png: data, ancho: info.width, alto: info.height };
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ bloques

function tablaPiezas(pdf: DocumentoPdf, datos: DatosModelo, enFalla: Set<number> = new Set()) {
  const cantidad = cantidades(datos);
  const { catalogos } = datos;
  const anchoCodigo = catalogos.length > 2 ? 70 : 88;
  const columnas: Columna[] = [
    { titulo: "N.º", ancho: 26, alinear: "center", fuente: "negrita" },
    { titulo: "Pieza" },
    { titulo: "Cant.", ancho: 30, alinear: "center" },
    { titulo: "SKU Poliway", ancho: 128, fuente: "mono" },
    ...catalogos.map((c): Columna => ({ titulo: `Código ${c.nombre}`, ancho: anchoCodigo, fuente: "mono" })),
  ];
  const filas: Fila[] = datos.piezas.map((p: PiezaModelo) => {
    const falla = enFalla.has(p.id);
    return {
      fondo: falla ? COLOR_PDF.fallaFondo : undefined,
      color: falla ? COLOR_PDF.falla : undefined,
      celdas: [
        numero(p),
        { texto: p.nombre, fuente: falla ? "negrita" : "normal", etiqueta: falla ? ETIQUETA_FALLA : undefined },
        String(cantidad(p.id)),
        p.codigoParte || "—",
        ...catalogos.map((c) => {
          const cod = p.codigos.find((x) => x.catalogoId === c.id);
          if (!cod) return { texto: SIN_CODIGO, fuente: "normal" as const, color: COLOR_PDF.tenue, cursiva: true };
          const estado = cod.estado as EstadoCodigo;
          return {
            texto: cod.codigo,
            etiqueta: requiereAviso(estado) ? ETIQUETA_CODIGO[estado as "REVISAR" | "DUDOSO"] : undefined,
          };
        }),
      ],
    };
  });
  pdf.tabla(columnas, filas, { vacio: "Este modelo aún no tiene piezas." });
  const leyenda: [Etiqueta, string][] = [];
  if (enFalla.size > 0) leyenda.push([ETIQUETA_FALLA, "marcada en falla"]);
  if (catalogos.length > 0) {
    leyenda.push([ETIQUETA_CODIGO.DUDOSO, "código dudoso, confirmar con el cliente"]);
    leyenda.push([ETIQUETA_CODIGO.REVISAR, "código por revisar"]);
  }
  if (leyenda.length) pdf.leyenda(leyenda);
  pdf.nota("Cant.: veces que la pieza aparece marcada en los planos del modelo.");
}

async function planos(pdf: DocumentoPdf, datos: DatosModelo, encabezado: string, enFalla: Set<number> = new Set()) {
  const porId = new Map(datos.piezas.map((p) => [p.id, p]));
  const total = datos.modelo.despieces.length;
  for (const [i, plano] of datos.modelo.despieces.entries()) {
    const imagen = await planoRasterizado(plano.archivo);
    const marcadores = plano.marcadores
      .filter((m) => porId.has(m.piezaId))
      .map((m) => {
        const p = porId.get(m.piezaId)!;
        return { x: m.x, y: m.y, etiqueta: p.itemNumero != null ? String(p.itemNumero) : "•", resaltado: enFalla.has(p.id) };
      });
    const enRojo = marcadores.filter((m) => m.resaltado).length;
    const detalle = [
      encabezado,
      total > 1 ? `Plano ${i + 1} de ${total}` : null,
      `${marcadores.length} ${marcadores.length === 1 ? "pieza marcada" : "piezas marcadas"}`,
      enRojo ? `${enRojo} en falla (en rojo)` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    if (!imagen) {
      pdf.nuevaPagina();
      pdf.seccion(plano.nombre);
      pdf.nota("Falta la imagen de este plano en el servidor; vuelve a subirla desde el despiece del modelo.", COLOR_PDF.falla);
      continue;
    }
    pdf.plano(plano.nombre, detalle, imagen, marcadores);
  }
}

function datosDelModelo(datos: DatosModelo): [string, string][] {
  const { modelo, catalogos, piezas } = datos;
  const cobertura = catalogos
    .map((c) => `${c.nombre}: ${piezas.filter((p) => p.codigos.some((x) => x.catalogoId === c.id)).length} de ${piezas.length}`)
    .join(" · ");
  return [
    ["Tipo de equipo", modelo.tipoEquipo.nombre],
    ["Modelo", modelo.nombre],
    ["Piezas", String(piezas.length)],
    ["Planos de despiece", String(modelo.despieces.length)],
    ["Códigos del cliente", cobertura || "Sin catálogos de cliente"],
    ["Estado", modelo.activo ? "Activo" : "Inactivo"],
    ...(modelo.descripcion ? ([["Descripción", modelo.descripcion]] as [string, string][]) : []),
  ];
}

// ------------------------------------------------------------------ fichas

export function fichaModelo(modeloId: number): Promise<{ pdf: Buffer; archivo: string }> {
  return enCola(() => generarFichaModelo(modeloId));
}

export function fichaEquipo(equipoId: number): Promise<{ pdf: Buffer; archivo: string }> {
  return enCola(() => generarFichaEquipo(equipoId));
}

async function generarFichaModelo(modeloId: number): Promise<{ pdf: Buffer; archivo: string }> {
  if (!Number.isInteger(modeloId)) throw new ErrorFicha(400, "Modelo no válido");
  const datos = await cargarModelo(modeloId);
  const { modelo } = datos;
  const pdf = new DocumentoPdf(`Ficha del modelo ${modelo.nombre} · ${modelo.tipoEquipo.nombre}`, await logosParaDocumentos(), {
    titulo: `Ficha del modelo ${modelo.nombre}`,
    asunto: modelo.tipoEquipo.nombre,
  });
  pdf.encabezadoLogos();
  pdf.titulo("Ficha del modelo", modelo.nombre, modelo.tipoEquipo.nombre);
  pdf.datos(datosDelModelo(datos), 3);
  pdf.seccion(`Piezas (${datos.piezas.length})`);
  tablaPiezas(pdf, datos);
  await planos(pdf, datos, `Modelo ${modelo.nombre}`);
  return { pdf: await pdf.terminar(), archivo: `Ficha_modelo_${nombreArchivo(modelo.nombre)}.pdf` };
}

async function generarFichaEquipo(equipoId: number): Promise<{ pdf: Buffer; archivo: string }> {
  if (!Number.isInteger(equipoId)) throw new ErrorFicha(400, "Equipo no válido");
  const equipo = await prisma.equipo.findUnique({
    where: { id: equipoId },
    include: {
      ubicacion: { select: { nombre: true } },
      tipoEquipo: { select: { nombre: true } },
      modelo: { select: { id: true, nombre: true } },
    },
  });
  if (!equipo) throw new ErrorFicha(404, "El equipo no existe");
  const datos = await cargarModelo(equipo.modeloId);

  // Inspecciones válidas, de la más reciente a la más antigua
  const inspecciones = await prisma.inspecciones.findMany({
    where: { equipoId, ...INSPECCION_VALIDA },
    include: {
      jornada: { select: { id: true, fecha: true, usuario: { select: { user: true } } } },
      respuestas: { include: { item: { select: { id: true, nombre: true, critico: true } } } },
      piezasFalla: { include: { pieza: { select: { id: true, nombre: true, itemNumero: true } } } },
    },
    orderBy: [{ jornada: { fecha: "desc" } }, { createdAt: "desc" }],
    take: 200,
  });
  const reglas = await prisma.alertasConfig.findMany({ where: { equipoId } });
  const regla = (itemId: number) => reglas.find((r) => r.itemId === itemId);
  const conFallas = inspecciones
    .map((insp) => ({
      insp,
      items: insp.respuestas.filter((r) => esFalla(r.estado, r.item.critico, regla(r.itemId))).map((r) => r.item.nombre),
    }))
    .filter((x) => x.items.length > 0 || x.insp.piezasFalla.length > 0)
    .slice(0, ULTIMAS);

  const mantenimientos = await prisma.mantenimientos.findMany({
    where: { equipoId },
    include: {
      usuario: { select: { user: true } },
      detalles: { include: { pieza: { select: { nombre: true, itemNumero: true } } } },
    },
    orderBy: [{ fecha: "desc" }, { id: "desc" }],
    take: ULTIMAS,
  });

  // Piezas en falla: las marcadas en la última inspección, salvo que un
  // mantenimiento posterior haya intervenido esa pieza.
  const ultima = inspecciones[0];
  const enFalla = new Set<number>();
  if (ultima) {
    const intervenidas = await prisma.mantenimientoDetalle.findMany({
      where: { mantenimiento: { equipoId, fecha: { gt: ultima.createdAt } } },
      select: { piezaId: true },
    });
    const resueltas = new Set(intervenidas.map((d) => d.piezaId));
    for (const f of ultima.piezasFalla) if (!resueltas.has(f.piezaId)) enFalla.add(f.piezaId);
  }

  const titulo = `Ficha del equipo ${equipo.codigo}`;
  const pdf = new DocumentoPdf(`${titulo} · ${equipo.modelo.nombre} · ${equipo.ubicacion.nombre}`, await logosParaDocumentos(), {
    titulo,
    asunto: `${equipo.tipoEquipo.nombre} ${equipo.modelo.nombre}`,
  });
  pdf.encabezadoLogos();
  pdf.titulo("Ficha del equipo", equipo.codigo, `${equipo.tipoEquipo.nombre} · Modelo ${equipo.modelo.nombre}`);

  pdf.seccion("Datos del equipo");
  pdf.datos(
    [
      ["Código", equipo.codigo],
      ["Serie", equipo.serie ?? ""],
      ["Ubicación", equipo.ubicacion.nombre],
      ["Estado", equipo.estado.charAt(0).toUpperCase() + equipo.estado.slice(1)],
      ["Orden en la ubicación", String(equipo.orden)],
      [
        "Última inspección",
        ultima ? `${fechaCorta(ultima.jornada.fecha)} · jornada #${ultima.jornada.id} · ${ultima.jornada.usuario.user}` : "Sin inspecciones",
      ],
      ...(equipo.descripcion ? ([["Descripción", equipo.descripcion]] as [string, string][]) : []),
    ],
    3,
  );
  pdf.seccion("Datos del modelo");
  pdf.datos(datosDelModelo(datos), 3);

  pdf.seccion(
    `Piezas (${datos.piezas.length})`,
    enFalla.size > 0
      ? `En rojo, ${enFalla.size === 1 ? "la pieza marcada" : `las ${enFalla.size} piezas marcadas`} en falla en la última inspección (${fechaCorta(ultima!.jornada.fecha)}) sin un mantenimiento posterior.`
      : ultima
        ? "Ninguna pieza quedó en falla en la última inspección."
        : undefined,
  );
  tablaPiezas(pdf, datos, enFalla);

  pdf.seccion(`Últimas ${ULTIMAS} inspecciones con fallas`);
  pdf.tabla(
    [
      { titulo: "Fecha", ancho: 58 },
      { titulo: "Jornada", ancho: 44, alinear: "center" },
      { titulo: "Inspector", ancho: 62 },
      { titulo: "Ítems en falla" },
      { titulo: "Piezas en falla" },
      { titulo: "Observación", ancho: 110 },
    ],
    conFallas.map(({ insp, items }) => ({
      celdas: [
        fechaCorta(insp.jornada.fecha),
        `#${insp.jornada.id}`,
        insp.jornada.usuario.user,
        { texto: items.join(", ") || "—", color: items.length ? COLOR_PDF.falla : COLOR_PDF.tenue },
        {
          texto:
            insp.piezasFalla
              .map((f) => (f.pieza.itemNumero != null ? `${f.pieza.itemNumero}. ${f.pieza.nombre}` : f.pieza.nombre))
              .join("\n") || "—",
          color: insp.piezasFalla.length ? COLOR_PDF.falla : COLOR_PDF.tenue,
        },
        insp.observacion?.trim() || "—",
      ],
    })),
    { vacio: "Sin inspecciones con fallas.", tamano: 8 },
  );

  pdf.seccion(`Últimos ${ULTIMAS} mantenimientos`);
  pdf.tabla(
    [
      { titulo: "Fecha", ancho: 58 },
      { titulo: "Tipo", ancho: 70 },
      { titulo: "Responsable", ancho: 66 },
      { titulo: "Piezas intervenidas" },
      { titulo: "Observación", ancho: 130 },
    ],
    mantenimientos.map((m) => ({
      celdas: [
        fechaCorta(m.fecha),
        m.tipo.charAt(0).toUpperCase() + m.tipo.slice(1),
        m.usuario.user,
        m.detalles
          .map((d) => `${ACCION[d.accion] ?? d.accion}: ${d.pieza.itemNumero != null ? `${d.pieza.itemNumero}. ` : ""}${d.pieza.nombre}`)
          .join("\n") || "—",
        m.observacionGeneral?.trim() || "—",
      ],
    })),
    { vacio: "Sin mantenimientos registrados.", tamano: 8 },
  );

  await planos(pdf, datos, `Equipo ${equipo.codigo} · Modelo ${equipo.modelo.nombre}`, enFalla);
  return { pdf: await pdf.terminar(), archivo: `Ficha_equipo_${nombreArchivo(equipo.codigo)}.pdf` };
}
