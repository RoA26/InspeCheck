/**
 * Cómo se lee una respuesta del checklist: OK, falla o no aplica.
 * Única fuente de la regla que antes estaba copiada en el dashboard y en los
 * reportes móviles.
 */

export type Clasificacion = "ok" | "falla" | "na";

// Valor que guarda el botón N/A
export const VALOR_NA = "na";

// Regla personalizada por equipo e ítem (AlertasConfig)
export type ReglaAlerta = { valorFalla: string };

export function esFalla(estado: string, critico: boolean, regla?: ReglaAlerta | null): boolean {
  const est = String(estado ?? "").toLowerCase().trim();
  if (!est || est === VALOR_NA) return false;
  if (regla) {
    const valor = regla.valorFalla.toLowerCase().trim();
    if (valor === "ignorar" || valor === "ninguno") return false;
    return est === valor;
  }
  if (critico) return est === "si" || est === "malo" || est === "x" || est === "defectuoso";
  return est === "no" || est === "malo" || est === "x" || est === "defectuoso";
}

// null = sin responder
export function clasificarRespuesta(
  item: { tipo: string; critico: boolean },
  respuesta: { estado?: string | null; observacion?: string | null } | undefined,
  regla?: ReglaAlerta | null
): Clasificacion | null {
  if (!respuesta) return null;
  const estado = String(respuesta.estado ?? "").toLowerCase().trim();
  if (item.tipo === "text") {
    return estado || String(respuesta.observacion ?? "").trim() ? "ok" : null;
  }
  if (!estado) return null;
  if (estado === VALOR_NA) return "na";
  return esFalla(estado, item.critico, regla) ? "falla" : "ok";
}
