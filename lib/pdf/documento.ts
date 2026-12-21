import fs from "fs";
import PDFDocument from "pdfkit";
import { encajar, repartirLogos, type LogoDocumento } from "@/lib/logos";
import { TEXTO_GENERADO, fechaGeneracion } from "@/lib/documentos/marca";

/**
 * Documento PDF con pdfkit (sin navegador ni LibreOffice: pocos MB de RAM).
 * Da el encabezado con los logos, títulos, bloques de datos, tablas que siguen
 * en la página siguiente repitiendo el encabezado, planos a página completa
 * con marcadores numerados y el pie «Página X de Y · fecha» en todas las
 * páginas. Lo usan las fichas de modelo y de equipo.
 */

export const COLOR_PDF = {
  texto: "#111417",
  suave: "#4b5563",
  tenue: "#6b7280",
  linea: "#d5d9dd",
  zebra: "#f6f7f8",
  encabezado: "#353b42",
  marca: "#5c8c27",
  marcaClaro: "#f3f9ea",
  falla: "#b91c1c",
  fallaFondo: "#fee2e2",
  fallaMarcador: "#dc2626",
  aviso: "#b45309",
  avisoFondo: "#fef3c7",
  grafito: "#111417",
};

const MARGEN = 40;
const ALTO_PIE = 30;
const ALTO_LOGOS = 42;

// Fuentes TTF con tildes, ñ y °: DejaVu en la imagen de Docker (font-dejavu),
// Liberation o Arial en otros equipos; si no hay ninguna, las de pdfkit.
const CANDIDATAS = {
  normal: [
    "/usr/share/fonts/dejavu/DejaVuSansCondensed.ttf",
    "/usr/share/fonts/TTF/DejaVuSansCondensed.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed.ttf",
    "/usr/share/fonts/liberation/LiberationSans-Regular.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "C:\\Windows\\Fonts\\arial.ttf",
  ],
  negrita: [
    "/usr/share/fonts/dejavu/DejaVuSansCondensed-Bold.ttf",
    "/usr/share/fonts/TTF/DejaVuSansCondensed-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf",
    "/usr/share/fonts/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "C:\\Windows\\Fonts\\arialbd.ttf",
  ],
  mono: [
    "/usr/share/fonts/dejavu/DejaVuSansMono.ttf",
    "/usr/share/fonts/TTF/DejaVuSansMono.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    "/usr/share/fonts/liberation/LiberationMono-Regular.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
    "C:\\Windows\\Fonts\\consola.ttf",
  ],
};
const RESPALDO = { normal: "Helvetica", negrita: "Helvetica-Bold", mono: "Courier" };

export type Fuente = keyof typeof CANDIDATAS;

let rutasFuentes: Record<Fuente, string | null> | null = null;
function fuentesDisponibles() {
  rutasFuentes ??= {
    normal: CANDIDATAS.normal.find((r) => fs.existsSync(r)) ?? null,
    negrita: CANDIDATAS.negrita.find((r) => fs.existsSync(r)) ?? null,
    mono: CANDIDATAS.mono.find((r) => fs.existsSync(r)) ?? null,
  };
  return rutasFuentes;
}

export type Etiqueta = { texto: string; color: string; fondo: string };

export type Celda =
  | string
  | {
      texto: string;
      fuente?: Fuente;
      color?: string;
      cursiva?: boolean;
      /** Pastilla bajo el texto, por ejemplo «Dudoso». */
      etiqueta?: Etiqueta;
    };

export type Columna = {
  titulo: string;
  /** Ancho en puntos; las columnas sin ancho se reparten el resto. */
  ancho?: number;
  alinear?: "left" | "center" | "right";
  fuente?: Fuente;
};

export type Fila = { celdas: Celda[]; fondo?: string; color?: string };

export type MarcadorPlano = { x: number; y: number; etiqueta: string; resaltado?: boolean };

export class DocumentoPdf {
  readonly doc: PDFKit.PDFDocument;
  private y = MARGEN;
  private readonly fuentes: Record<Fuente, string>;
  private readonly generado = fechaGeneracion();

  /**
   * @param tituloCorrido texto del encabezado de las páginas 2 en adelante
   * @param logos copias PNG de los logos, en orden
   */
  constructor(
    private readonly tituloCorrido: string,
    private readonly logos: LogoDocumento[],
    metadatos: { titulo: string; asunto?: string },
  ) {
    const rutas = fuentesDisponibles();
    this.doc = new PDFDocument({
      size: "A4",
      margin: MARGEN,
      bufferPages: true,
      autoFirstPage: false,
      // Con una fuente propia pdfkit no carga Helvetica al empezar
      ...(rutas.normal ? { font: rutas.normal } : {}),
      info: { Title: metadatos.titulo, Subject: metadatos.asunto, Creator: TEXTO_GENERADO, Producer: TEXTO_GENERADO },
    });
    for (const f of ["normal", "negrita", "mono"] as const) {
      const ruta = rutas[f];
      if (ruta) this.doc.registerFont(f, ruta);
    }
    this.fuentes = {
      normal: rutas.normal ? "normal" : RESPALDO.normal,
      negrita: rutas.negrita ? "negrita" : RESPALDO.negrita,
      mono: rutas.mono ? "mono" : RESPALDO.mono,
    };
    this.nuevaPagina();
  }

  // ---------------------------------------------------------------- páginas

  private get ancho() {
    return this.doc.page.width - MARGEN * 2;
  }
  private get limite() {
    return this.doc.page.height - MARGEN - ALTO_PIE + 10;
  }

  private fuente(f: Fuente, tamano: number) {
    this.doc.font(this.fuentes[f]).fontSize(tamano);
    return this.doc;
  }

  /** Página nueva; desde la segunda lleva un encabezado corto con el título. */
  nuevaPagina(orientacion: "portrait" | "landscape" = "portrait") {
    this.doc.addPage({ size: "A4", layout: orientacion, margin: MARGEN });
    this.y = MARGEN;
    if (this.doc.bufferedPageRange().count > 1) {
      this.fuente("negrita", 8).fillColor(COLOR_PDF.tenue);
      this.doc.text(this.tituloCorrido, MARGEN, this.y, { width: this.ancho, lineBreak: false, ellipsis: true });
      this.y += 13;
      this.doc.moveTo(MARGEN, this.y).lineTo(MARGEN + this.ancho, this.y).lineWidth(0.5).strokeColor(COLOR_PDF.linea).stroke();
      this.y += 10;
    }
  }

  /** Salta de página si lo que sigue no cabe. */
  asegurar(alto: number) {
    if (this.y + alto > this.limite) this.nuevaPagina();
  }

  espacio(puntos: number) {
    this.y += puntos;
  }

  // ---------------------------------------------------------------- bloques

  /** Logos de la empresa arriba: el último a la derecha y los demás a la izquierda. */
  encabezadoLogos() {
    const x0 = MARGEN;
    const ancho = this.ancho;
    if (this.logos.length > 0) {
      const { izquierda, derecha } = repartirLogos(this.logos);
      const maxAncho = Math.min(170, (ancho - 16 * (this.logos.length - 1)) / this.logos.length);
      let x = x0;
      for (const l of izquierda) {
        const m = encajar(l.ancho, l.alto, maxAncho, ALTO_LOGOS);
        this.doc.image(l.png, x, this.y + (ALTO_LOGOS - m.alto) / 2, { width: m.ancho, height: m.alto });
        x += m.ancho + 16;
      }
      let xd = x0 + ancho;
      for (const l of [...derecha].reverse()) {
        const m = encajar(l.ancho, l.alto, maxAncho, ALTO_LOGOS);
        xd -= m.ancho;
        this.doc.image(l.png, xd, this.y + (ALTO_LOGOS - m.alto) / 2, { width: m.ancho, height: m.alto });
        xd -= 16;
      }
      this.y += ALTO_LOGOS + 8;
    }
    this.doc.moveTo(x0, this.y).lineTo(x0 + ancho, this.y).lineWidth(1.5).strokeColor(COLOR_PDF.marca).stroke();
    this.y += 12;
  }

  /** Título del documento: etiqueta pequeña, nombre grande y detalle. */
  titulo(etiqueta: string, nombre: string, detalle?: string) {
    this.fuente("negrita", 8).fillColor(COLOR_PDF.marca);
    this.doc.text(etiqueta.toUpperCase(), MARGEN, this.y, { width: this.ancho, characterSpacing: 0.6 });
    this.y = this.doc.y + 2;
    this.fuente("negrita", 20).fillColor(COLOR_PDF.texto);
    this.doc.text(nombre, MARGEN, this.y, { width: this.ancho });
    this.y = this.doc.y + 1;
    if (detalle) {
      this.fuente("normal", 10).fillColor(COLOR_PDF.suave);
      this.doc.text(detalle, MARGEN, this.y, { width: this.ancho });
      this.y = this.doc.y;
    }
    this.y += 12;
  }

  /** Título de sección con una línea debajo. */
  seccion(texto: string, nota?: string) {
    this.asegurar(48);
    this.fuente("negrita", 11).fillColor(COLOR_PDF.texto);
    this.doc.text(texto, MARGEN, this.y, { width: this.ancho });
    this.y = this.doc.y + 3;
    this.doc.moveTo(MARGEN, this.y).lineTo(MARGEN + this.ancho, this.y).lineWidth(0.75).strokeColor(COLOR_PDF.linea).stroke();
    this.y += 5;
    if (nota) this.nota(nota);
  }

  /** Texto pequeño y gris. */
  nota(texto: string, color: string = COLOR_PDF.tenue) {
    this.fuente("normal", 8).fillColor(color);
    const alto = this.doc.heightOfString(texto, { width: this.ancho });
    this.asegurar(alto + 4);
    this.doc.text(texto, MARGEN, this.y, { width: this.ancho });
    this.y = this.doc.y + 5;
  }

  /** Pares etiqueta/valor en una rejilla de columnas. */
  datos(pares: [string, string][], columnas = 2) {
    const gap = 14;
    const anchoCol = (this.ancho - gap * (columnas - 1)) / columnas;
    for (let i = 0; i < pares.length; i += columnas) {
      const grupo = pares.slice(i, i + columnas);
      const altos = grupo.map(([, v]) => {
        this.fuente("normal", 9.5);
        return 11 + this.doc.heightOfString(v || "—", { width: anchoCol });
      });
      const alto = Math.max(...altos) + 6;
      this.asegurar(alto);
      grupo.forEach(([etiqueta, valor], k) => {
        const x = MARGEN + k * (anchoCol + gap);
        this.fuente("negrita", 7).fillColor(COLOR_PDF.tenue);
        this.doc.text(etiqueta.toUpperCase(), x, this.y, { width: anchoCol, characterSpacing: 0.4, lineBreak: false });
        this.fuente("normal", 9.5).fillColor(COLOR_PDF.texto);
        this.doc.text(valor || "—", x, this.y + 10, { width: anchoCol });
      });
      this.y += alto;
    }
    this.y += 6;
  }

  /** Tabla con ajuste de texto; si no cabe, sigue en otra página con el encabezado repetido. */
  tabla(columnas: Columna[], filas: Fila[], opciones: { vacio?: string; tamano?: number } = {}) {
    const tam = opciones.tamano ?? 8.5;
    const pad = 4;
    const fijos = columnas.reduce((s, c) => s + (c.ancho ?? 0), 0);
    const flexibles = columnas.filter((c) => !c.ancho).length;
    const anchoFlex = flexibles ? Math.max(40, (this.ancho - fijos) / flexibles) : 0;
    const anchos = columnas.map((c) => c.ancho ?? anchoFlex);

    const dibujarEncabezado = () => {
      this.fuente("negrita", 7.5);
      const alto = Math.max(...columnas.map((c, i) => this.doc.heightOfString(c.titulo, { width: anchos[i] - pad * 2 }))) + pad * 2;
      this.doc.rect(MARGEN, this.y, this.ancho, alto).fill(COLOR_PDF.encabezado);
      let x = MARGEN;
      columnas.forEach((c, i) => {
        this.fuente("negrita", 7.5).fillColor("#ffffff");
        this.doc.text(c.titulo, x + pad, this.y + pad, { width: anchos[i] - pad * 2, align: c.alinear ?? "left" });
        x += anchos[i];
      });
      this.y += alto;
    };

    const normalizar = (c: Celda) => (typeof c === "string" ? { texto: c } : c);
    const altoFila = (f: Fila) =>
      Math.max(
        ...f.celdas.map((c, i) => {
          const celda = normalizar(c);
          this.fuente(celda.fuente ?? columnas[i].fuente ?? "normal", tam);
          const h = this.doc.heightOfString(celda.texto || " ", { width: anchos[i] - pad * 2 });
          return h + (celda.etiqueta ? 11 : 0);
        }),
      ) +
      pad * 2;

    this.asegurar(40);
    dibujarEncabezado();
    if (filas.length === 0) {
      this.fuente("normal", tam).fillColor(COLOR_PDF.tenue);
      this.doc.text(opciones.vacio ?? "Sin datos", MARGEN + pad, this.y + pad, { width: this.ancho - pad * 2, oblique: true });
      this.y = this.doc.y + pad + 6;
      return;
    }

    filas.forEach((fila, n) => {
      const alto = altoFila(fila);
      if (this.y + alto > this.limite) {
        this.nuevaPagina();
        dibujarEncabezado();
      }
      const fondo = fila.fondo ?? (n % 2 === 1 ? COLOR_PDF.zebra : null);
      if (fondo) this.doc.rect(MARGEN, this.y, this.ancho, alto).fill(fondo);
      let x = MARGEN;
      fila.celdas.forEach((c, i) => {
        const celda = normalizar(c);
        const col = columnas[i];
        this.fuente(celda.fuente ?? col.fuente ?? "normal", tam).fillColor(celda.color ?? fila.color ?? COLOR_PDF.texto);
        this.doc.text(celda.texto, x + pad, this.y + pad, {
          width: anchos[i] - pad * 2,
          align: col.alinear ?? "left",
          oblique: celda.cursiva ? 10 : false,
        });
        if (celda.etiqueta) this.pastilla(celda.etiqueta, x + pad, this.doc.y + 1.5, col.alinear, anchos[i] - pad * 2);
        x += anchos[i];
      });
      this.doc
        .moveTo(MARGEN, this.y + alto)
        .lineTo(MARGEN + this.ancho, this.y + alto)
        .lineWidth(0.4)
        .strokeColor(COLOR_PDF.linea)
        .stroke();
      this.y += alto;
    });
    this.y += 8;
  }

  private pastilla(e: Etiqueta, x: number, y: number, alinear: Columna["alinear"], anchoDisponible: number) {
    this.fuente("negrita", 6.5);
    const ancho = this.doc.widthOfString(e.texto) + 8;
    const xi = alinear === "center" ? x + (anchoDisponible - ancho) / 2 : alinear === "right" ? x + anchoDisponible - ancho : x;
    this.doc.roundedRect(xi, y, ancho, 9, 4.5).fill(e.fondo);
    this.fuente("negrita", 6.5).fillColor(e.color);
    this.doc.text(e.texto, xi + 4, y + 1.6, { width: ancho, lineBreak: false });
  }

  /** Leyenda en una línea con pastillas de ejemplo: [[etiqueta, explicación]]. */
  leyenda(items: [Etiqueta, string][]) {
    this.asegurar(16);
    let x = MARGEN;
    for (const [e, texto] of items) {
      this.pastilla(e, x, this.y, "left", 100);
      this.fuente("negrita", 6.5);
      x += this.doc.widthOfString(e.texto) + 12;
      this.fuente("normal", 7.5).fillColor(COLOR_PDF.tenue);
      this.doc.text(texto, x, this.y + 1, { lineBreak: false });
      x += this.doc.widthOfString(texto) + 16;
    }
    this.y += 16;
  }

  /**
   * Plano en una página propia (horizontal si es más ancho que alto), lo más
   * grande posible, con los marcadores numerados encima. Los resaltados van en
   * rojo (piezas en falla).
   */
  plano(titulo: string, detalle: string, imagen: { png: Buffer; ancho: number; alto: number }, marcadores: MarcadorPlano[]) {
    this.nuevaPagina(imagen.ancho > imagen.alto * 1.15 ? "landscape" : "portrait");
    this.fuente("negrita", 12).fillColor(COLOR_PDF.texto);
    this.doc.text(titulo, MARGEN, this.y, { width: this.ancho });
    this.y = this.doc.y + 1;
    if (detalle) {
      this.fuente("normal", 8).fillColor(COLOR_PDF.tenue);
      this.doc.text(detalle, MARGEN, this.y, { width: this.ancho });
      this.y = this.doc.y;
    }
    this.y += 8;

    const caja = { ancho: this.ancho, alto: this.limite - this.y - 4 };
    const m = encajar(imagen.ancho, imagen.alto, caja.ancho, caja.alto);
    const x0 = MARGEN + (caja.ancho - m.ancho) / 2;
    const y0 = this.y;
    this.doc.image(imagen.png, x0, y0, { width: m.ancho, height: m.alto });
    this.doc.rect(x0, y0, m.ancho, m.alto).lineWidth(0.5).strokeColor(COLOR_PDF.linea).stroke();

    const r = Math.max(6.5, Math.min(11, Math.min(m.ancho, m.alto) * 0.018));
    // Primero los normales y encima los resaltados
    const ordenados = [...marcadores].sort((a, b) => Number(!!a.resaltado) - Number(!!b.resaltado));
    for (const mk of ordenados) {
      const cx = x0 + (mk.x / 100) * m.ancho;
      const cy = y0 + (mk.y / 100) * m.alto;
      this.doc.circle(cx, cy, r + 1.4).fill("#ffffff");
      this.doc.circle(cx, cy, r).fill(mk.resaltado ? COLOR_PDF.fallaMarcador : COLOR_PDF.grafito);
      const tam = mk.etiqueta.length > 2 ? r * 0.8 : r * 1.05;
      this.fuente("negrita", tam).fillColor("#ffffff");
      const h = this.doc.currentLineHeight();
      this.doc.text(mk.etiqueta, cx - r * 1.5, cy - h / 2 + tam * 0.06, { width: r * 3, align: "center", lineBreak: false });
    }
    this.y = y0 + m.alto + 6;
  }

  // ---------------------------------------------------------------- final

  private iconoApp(x: number, y: number, lado: number) {
    const d = this.doc;
    d.save();
    d.translate(x, y).scale(lado / 64);
    d.roundedRect(0, 0, 64, 64, 14).fill("#111417");
    d.translate(9, 9).scale(0.72);
    d.circle(27, 27, 19).lineWidth(7).strokeColor("#8bc34a").stroke();
    d.moveTo(41, 41).lineTo(57, 57).lineWidth(9).lineCap("round").strokeColor("#8bc34a").stroke();
    d.moveTo(18, 27.5).lineTo(24.5, 34).lineTo(37, 21).lineWidth(5.5).lineCap("round").lineJoin("round").strokeColor("#ffffff").stroke();
    d.restore();
  }

  /** Pone el pie en todas las páginas y devuelve los bytes del PDF. */
  terminar(): Promise<Buffer> {
    const { start, count } = this.doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      this.doc.switchToPage(i);
      const p = this.doc.page;
      const margenInferior = p.margins.bottom;
      p.margins.bottom = 0; // escribir en el margen sin que pdfkit abra otra página
      const ancho = p.width - MARGEN * 2;
      const y = p.height - MARGEN + 8;
      this.doc.moveTo(MARGEN, y - 7).lineTo(MARGEN + ancho, y - 7).lineWidth(0.5).strokeColor(COLOR_PDF.linea).stroke();
      this.iconoApp(MARGEN, y - 1, 10);
      this.fuente("normal", 7.5).fillColor(COLOR_PDF.tenue);
      this.doc.text(TEXTO_GENERADO, MARGEN + 14, y + 0.5, { lineBreak: false });
      const derecha = `Página ${i - start + 1} de ${count} · ${this.generado}`;
      this.doc.text(derecha, MARGEN, y + 0.5, { width: ancho, align: "right", lineBreak: false });
      p.margins.bottom = margenInferior;
    }
    return new Promise((resolve, reject) => {
      const partes: Buffer[] = [];
      this.doc.on("data", (b: Buffer) => partes.push(b));
      this.doc.on("end", () => resolve(Buffer.concat(partes)));
      this.doc.on("error", reject);
      this.doc.end();
    });
  }
}

/** Respuesta HTTP con el PDF para verlo en el navegador. */
export function respuestaPdf(pdf: Buffer, archivo: string): Response {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(archivo)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
