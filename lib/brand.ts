// Identidad de la aplicación en un solo lugar.
export const BRAND = {
  nombre: "InspeCheck",
  descripcion: "Sistema de inspección y gestión de equipos",
} as const;

// Título del checklist diario en los Excel, con los tipos de equipo de la jornada
export function tituloChecklistDiario(tiposEquipo: string[]): string {
  const tipos = [...new Set(tiposEquipo)].join(", ").toUpperCase();
  return `${BRAND.nombre}\nCHECK-LIST DIARIO — ${tipos || "EQUIPOS"}`;
}
