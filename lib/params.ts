/**
 * Lee el id del equipo de la query. Acepta también "canonId", el nombre que
 * usaban las rutas /api/canones (redirigidas a /api/equipos con su query).
 */
export function equipoIdDeQuery(searchParams: URLSearchParams): string | null {
  return searchParams.get("equipoId") ?? searchParams.get("canonId");
}
