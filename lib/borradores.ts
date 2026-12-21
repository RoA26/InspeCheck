/**
 * Autoguardado de la inspección en el navegador.
 *
 * Cada cambio se escribe de inmediato en localStorage (sobrevive a cerrar la
 * pestaña o a perder la señal) y se envía al servidor poco después. Un
 * borrador sale de la cola solo cuando el servidor confirma esa misma
 * versión; si no hay conexión se reintenta al volver la señal.
 */

export type RespuestaBorrador = { itemId: number; estado: string; observacion: string | null };
export type FallaBorrador = { itemId: number; piezaId: number; observacion: string | null; foto: string | null };

export type Borrador = {
  jornadaId: number;
  equipoId: number;
  observacion: string;
  respuestas: RespuestaBorrador[];
  piezasFalla: FallaBorrador[];
  completa: boolean;
};

type Guardado = Borrador & { version: number; rechazo?: string };

export type EstadoGuardado = "guardado" | "pendiente" | "guardando" | "sin_conexion" | "error";

export type Instantanea = {
  estado: EstadoGuardado;
  pendientes: number;
  mensaje: string | null;
};

export type ResultadoSincronizacion =
  | { ok: true }
  | { ok: false; sinConexion: boolean; mensaje: string };

const CLAVE = "inspecheck:borradores:v1";
const ESPERA_MS = 800;
const REINTENTOS_MS = [3000, 10000, 30000];

const clave = (jornadaId: number, equipoId: number) => `${jornadaId}:${equipoId}`;

function leer(): Record<string, Guardado> {
  if (typeof window === "undefined") return {};
  try {
    const v = JSON.parse(window.localStorage.getItem(CLAVE) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

function escribir(todo: Record<string, Guardado>) {
  try {
    if (Object.keys(todo).length === 0) window.localStorage.removeItem(CLAVE);
    else window.localStorage.setItem(CLAVE, JSON.stringify(todo));
  } catch {
    // Sin espacio o almacenamiento bloqueado: queda solo el envío al servidor
  }
}

// --- Estado observable (useSyncExternalStore) ---

let instantanea: Instantanea = { estado: "guardado", pendientes: 0, mensaje: null };
const oyentes = new Set<() => void>();

function publicar(cambio: Partial<Instantanea>) {
  const pendientes = Object.keys(leer()).length;
  instantanea = { ...instantanea, ...cambio, pendientes };
  oyentes.forEach((f) => f());
}

export function suscribir(f: () => void) {
  oyentes.add(f);
  return () => {
    oyentes.delete(f);
  };
}

export const obtenerInstantanea = () => instantanea;
const instantaneaServidor: Instantanea = { estado: "guardado", pendientes: 0, mensaje: null };
export const obtenerInstantaneaServidor = () => instantaneaServidor;

// --- Cola ---

let temporizador: ReturnType<typeof setTimeout> | null = null;
let reintento = 0;
let enCurso: Promise<ResultadoSincronizacion> | null = null;
let contador = 0;
// Cómo quedó cada equipo en el servidor tras su último envío
const resultados = new Map<string, { completa: boolean }>();

/** Borrador aún sin confirmar por el servidor para ese equipo, si lo hay. */
export function borradorPendiente(jornadaId: number, equipoId: number): Borrador | null {
  return leer()[clave(jornadaId, equipoId)] ?? null;
}

export function hayPendientes(jornadaId?: number) {
  const todos = Object.values(leer());
  return jornadaId == null ? todos.length > 0 : todos.some((b) => b.jornadaId === jornadaId);
}

/** Último resultado del servidor para el equipo (completa o borrador). */
export function resultadoServidor(jornadaId: number, equipoId: number) {
  return resultados.get(clave(jornadaId, equipoId)) ?? null;
}

/** Guarda el borrador en el dispositivo y programa su envío. */
export function registrarBorrador(b: Borrador) {
  const todo = leer();
  todo[clave(b.jornadaId, b.equipoId)] = { ...b, version: Date.now() * 1000 + (contador++ % 1000) };
  escribir(todo);
  publicar({ estado: "pendiente", mensaje: null });
  programar(ESPERA_MS);
}

/** Olvida los borradores de una jornada (cancelada o finalizada). */
export function descartarJornada(jornadaId: number) {
  const todo = leer();
  for (const [k, b] of Object.entries(todo)) if (b.jornadaId === jornadaId) delete todo[k];
  escribir(todo);
  publicar({ estado: instantanea.estado === "error" ? "guardado" : instantanea.estado, mensaje: null });
}

function programar(ms: number) {
  if (typeof window === "undefined") return;
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    temporizador = null;
    void sincronizar();
  }, ms);
}

async function enviar(b: Guardado, keepalive = false) {
  const cuerpo: Borrador = {
    jornadaId: b.jornadaId,
    equipoId: b.equipoId,
    observacion: b.observacion,
    respuestas: b.respuestas,
    piezasFalla: b.piezasFalla,
    completa: b.completa,
  };
  return fetch("/api/inspecciones", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
    keepalive,
  });
}

async function mensajeDe(res: Response) {
  try {
    return String((await res.json()).message ?? "");
  } catch {
    return "";
  }
}

async function vaciarCola(): Promise<ResultadoSincronizacion> {
  publicar({ estado: "guardando" });
  for (const [k, b] of Object.entries(leer())) {
    if (b.rechazo) continue;
    let res: Response;
    try {
      res = await enviar(b);
    } catch {
      const r = { ok: false as const, sinConexion: true, mensaje: "Sin conexión: lo respondido queda en este dispositivo y se enviará al volver la señal." };
      publicar({ estado: "sin_conexion", mensaje: r.mensaje });
      return r;
    }
    const todo = leer();
    if (res.ok) {
      const datos = await res.json().catch(() => ({}));
      resultados.set(k, { completa: Boolean(datos.completa) });
      // Solo sale de la cola si nadie lo cambió mientras viajaba
      if (todo[k]?.version === b.version) {
        delete todo[k];
        escribir(todo);
      }
      continue;
    }
    const mensaje = (await mensajeDe(res)) || "No se pudo guardar";
    if (res.status === 401) {
      const r = { ok: false as const, sinConexion: false, mensaje: "Tu sesión venció. Vuelve a iniciar sesión; lo respondido sigue en este dispositivo." };
      publicar({ estado: "error", mensaje: r.mensaje });
      return r;
    }
    if (res.status >= 500) {
      const r = { ok: false as const, sinConexion: false, mensaje: `${mensaje}. Se reintentará en unos segundos.` };
      publicar({ estado: "error", mensaje: r.mensaje });
      return r;
    }
    // Jornada cerrada, ajena o inexistente: el borrador ya no tiene destino
    if (res.status === 403 || res.status === 404 || res.status === 409) {
      delete todo[k];
    } else if (todo[k]?.version === b.version) {
      // Datos rechazados: se conserva, pero no se reintenta hasta el próximo cambio
      todo[k] = { ...b, rechazo: mensaje };
    }
    escribir(todo);
    publicar({ estado: "error", mensaje });
    return { ok: false, sinConexion: false, mensaje };
  }
  const quedan = Object.values(leer()).filter((b) => !b.rechazo).length;
  if (quedan > 0) return vaciarCola();
  publicar({ estado: "guardado", mensaje: null });
  return { ok: true };
}

/** Envía ya todo lo pendiente; resuelve cuando el servidor confirmó o falló. */
export async function sincronizar(): Promise<ResultadoSincronizacion> {
  if (temporizador) {
    clearTimeout(temporizador);
    temporizador = null;
  }
  // Uno a la vez: si ya hay un envío, se espera y se vuelve a revisar la cola
  while (enCurso) await enCurso;
  if (!hayPendientes()) {
    if (instantanea.estado !== "error") publicar({ estado: "guardado", mensaje: null });
    return { ok: true };
  }
  enCurso = vaciarCola();
  try {
    const r = await enCurso;
    if (r.ok) reintento = 0;
    else if (instantanea.estado === "sin_conexion" || /reintentará/.test(r.mensaje)) {
      programar(REINTENTOS_MS[Math.min(reintento++, REINTENTOS_MS.length - 1)]);
    }
    return r;
  } finally {
    enCurso = null;
  }
}

/** Al ocultar o cerrar la página: envío que el navegador completa aunque se vaya. */
export function enviarAlSalir() {
  if (temporizador) {
    clearTimeout(temporizador);
    temporizador = null;
  }
  // Quedan en la cola: el guardado es idempotente y se confirman al volver
  for (const b of Object.values(leer())) if (!b.rechazo) void enviar(b, true).catch(() => {});
}

/** Hay cambios que el servidor aún no confirmó. */
export function cambiosSinGuardar() {
  return Object.values(leer()).some((b) => !b.rechazo) || enCurso !== null;
}

/** Al volver la señal se reintenta enseguida. */
export function alVolverConexion() {
  reintento = 0;
  void sincronizar();
}
