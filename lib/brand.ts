// Identidad de la aplicación en un solo lugar.
export const BRAND = {
  nombre: "InspeCheck",
  descripcion: "Sistema de inspección y gestión de equipos",
} as const;

// Logo de la app (el mismo dibujo de app/icon.svg) para el pie de los documentos
export const ICONO_APP_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#111417"/>' +
  '<g transform="translate(9 9) scale(0.72)"><circle cx="27" cy="27" r="19" fill="none" stroke="#8bc34a" stroke-width="7"/>' +
  '<path d="M41 41 57 57" stroke="#8bc34a" stroke-width="9" stroke-linecap="round"/>' +
  '<path d="M18 27.5l6.5 6.5L37 21" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></g></svg>';

// Título del checklist diario en los Excel, con los tipos de equipo de la jornada
export function tituloChecklistDiario(tiposEquipo: string[]): string {
  const tipos = [...new Set(tiposEquipo)].join(", ").toUpperCase();
  return `${BRAND.nombre}\nCHECK-LIST DIARIO — ${tipos || "EQUIPOS"}`;
}
