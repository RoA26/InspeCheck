export type NivelSalud = "correcto" | "advertencia" | "critico";

/**
 * Relación entre el texto de una falla (ítem de inspección o falla de hoja de
 * vida) y el nombre de las piezas que afecta. Cuando el mapeo manual
 * ítem → pieza no existe, se usa esta coincidencia por palabras clave.
 */
const GRUPOS: { falla: string[]; pieza: string[]; nivel: NivelSalud }[] = [
  { falla: ["SOLENOIDE", "BOBINA"], pieza: ["SOLENOIDE", "BOBINA"], nivel: "critico" },
  {
    falla: ["FUGA", "MANGUERA", "ACOPLE"],
    pieza: ["MANGUERA", "ACOPLE", "CONECTOR", "TUBO"],
    nivel: "critico",
  },
  {
    falla: ["MANÓMETRO", "MANOMETRO", "PRESIÓN", "PRESION"],
    pieza: ["MANOMETRO", "PRESION"],
    nivel: "critico",
  },
  { falla: ["SILENCIADOR"], pieza: ["SILENCIADOR"], nivel: "critico" },
  {
    falla: ["TORNILLO", "PERNO", "ANCLAJE"],
    pieza: ["TORNILLO", "PERNO", "ANCLAJE"],
    nivel: "advertencia",
  },
];

const contiene = (texto: string, palabras: string[]) => {
  const t = texto.toUpperCase();
  return palabras.some((p) => t.includes(p));
};

// Nivel que una falla impone a una pieza por coincidencia de palabras, o null
export function nivelPorPalabras(textoFalla: string, nombrePieza: string): NivelSalud | null {
  let nivel: NivelSalud | null = null;
  for (const g of GRUPOS) {
    if (contiene(textoFalla, g.falla) && contiene(nombrePieza, g.pieza)) {
      if (g.nivel === "critico") return "critico";
      nivel = g.nivel;
    }
  }
  return nivel;
}

// true si intervenir esta pieza resuelve la falla (misma familia de palabras)
export function piezaResuelveFalla(nombrePieza: string, textoFalla: string): boolean {
  return GRUPOS.some((g) => contiene(textoFalla, g.falla) && contiene(nombrePieza, g.pieza));
}

// El peor de dos niveles
export function peorNivel(a: NivelSalud, b: NivelSalud | null): NivelSalud {
  const orden: NivelSalud[] = ["correcto", "advertencia", "critico"];
  return b && orden.indexOf(b) > orden.indexOf(a) ? b : a;
}
