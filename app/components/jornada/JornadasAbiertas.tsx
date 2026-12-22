"use client";

import { useEffect, useRef, useState } from "react";
import { Ban, CloudOff, Loader2, PauseCircle, Play, PlayCircle, Check, AlertTriangle } from "lucide-react";
import { DialogoCancelarJornada, DialogoConfirmar } from "@/app/components/jornada/Dialogos";
import { cancelarJornada, listarJornadasAbiertas, type JornadaAbierta } from "@/app/components/jornada/acciones";
import type { Instantanea } from "@/lib/borradores";

const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Jornadas en progreso o pausadas, con "Continuar" y "Cancelar". El técnico
 * ve las suyas; el admin, las de todos (con el nombre del técnico).
 */
export default function JornadasAbiertas({
  miId,
  esAdmin,
  onContinuar,
  grande,
  onCargadas,
}: {
  miId: number | null;
  esAdmin: boolean;
  onContinuar: (j: JornadaAbierta) => Promise<void> | void;
  // Botones y textos más grandes (móvil)
  grande?: boolean;
  onCargadas?: (lista: JornadaAbierta[]) => void;
}) {
  const [lista, setLista] = useState<JornadaAbierta[] | null>(null);
  const [error, setError] = useState("");
  const [abriendo, setAbriendo] = useState<number | null>(null);
  const [confirmarAjena, setConfirmarAjena] = useState<JornadaAbierta | null>(null);
  const [aCancelar, setACancelar] = useState<JornadaAbierta | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [errorDialogo, setErrorDialogo] = useState("");

  // Cambia para volver a pedir la lista (tras cancelar una)
  const [recarga, setRecarga] = useState(0);
  const cargadas = useRef(onCargadas);
  useEffect(() => {
    cargadas.current = onCargadas;
  });

  useEffect(() => {
    let vigente = true;
    listarJornadasAbiertas()
      .then((l) => {
        if (!vigente) return;
        setLista(l);
        setError("");
        cargadas.current?.(l);
      })
      .catch((e) => {
        if (!vigente) return;
        setError(e instanceof Error ? e.message : "Error al cargar las jornadas");
        setLista([]);
      });
    return () => {
      vigente = false;
    };
  }, [recarga]);

  const continuar = async (j: JornadaAbierta) => {
    setConfirmarAjena(null);
    setAbriendo(j.id);
    try {
      await onContinuar(j);
    } finally {
      setAbriendo(null);
    }
  };

  const pedirContinuar = (j: JornadaAbierta) => {
    // Otro técnico puede tenerla abierta en su equipo
    if (j.usuarioId !== miId && j.estado === "en_progreso") setConfirmarAjena(j);
    else void continuar(j);
  };

  const confirmarCancelacion = async (motivo: string) => {
    if (!aCancelar) return;
    setCancelando(true);
    setErrorDialogo("");
    try {
      await cancelarJornada(aCancelar.id, motivo);
      setACancelar(null);
      setRecarga((n) => n + 1);
    } catch (e) {
      setErrorDialogo(e instanceof Error ? e.message : "No se pudo cancelar");
    } finally {
      setCancelando(false);
    }
  };

  if (lista === null) return null;
  if (lista.length === 0 && !error) return null;

  const texto = grande ? "text-base" : "text-sm";

  return (
    <section className="space-y-2" aria-label="Jornadas por retomar">
      <h3 className={`${grande ? "text-sm" : "text-xs"} font-bold text-gray-500 uppercase tracking-wider px-1`}>
        {esAdmin ? "Jornadas abiertas" : "Tus jornadas por retomar"}
      </h3>
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      <ul className="space-y-2">
        {lista.map((j) => {
          const pausada = j.estado === "pausada";
          const ajena = j.usuarioId !== miId;
          return (
            <li key={j.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className={`${texto} font-bold text-gray-900 truncate`}>{j.ubicacion.nombre}</p>
                  <p className="text-xs text-gray-500">
                    Jornada #{j.id} · {fechaCorta(j.fecha)}
                    {ajena && <> · <span className="font-semibold text-gray-700">{j.usuario.user}</span></>}
                  </p>
                  <p className="text-xs text-gray-500">
                    {j.equiposCompletos} de {j.equiposTotal} equipos resueltos
                    {j.equipoActual && <> · quedó en <span className="font-semibold text-gray-700">{j.equipoActual.codigo}</span></>}
                  </p>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                    pausada ? "bg-gray-50 border-gray-200 text-gray-600" : "bg-amber-50 border-amber-200 text-amber-700"
                  }`}
                >
                  {pausada ? <PauseCircle size={12} /> : <PlayCircle size={12} />}
                  {pausada ? "Pausada" : "En progreso"}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => pedirContinuar(j)}
                  disabled={abriendo !== null}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold shadow-sm disabled:opacity-60 ${
                    grande ? "min-h-12 text-base" : "min-h-10 text-sm"
                  }`}
                >
                  {abriendo === j.id ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                  Continuar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorDialogo("");
                    setACancelar(j);
                  }}
                  disabled={abriendo !== null}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 rounded-xl border border-gray-200 text-gray-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 font-semibold disabled:opacity-60 ${
                    grande ? "min-h-12 text-base" : "min-h-10 text-sm"
                  }`}
                >
                  <Ban size={16} />
                  Cancelar
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {confirmarAjena && (
        <DialogoConfirmar
          titulo="Continuar jornada de otro técnico"
          mensaje={
            <p>
              {confirmarAjena.usuario.user} tiene esta jornada en progreso. Si ambos responden a la vez el mismo equipo,
              el último cambio reemplaza al anterior. La jornada sigue a nombre de {confirmarAjena.usuario.user}.
            </p>
          }
          confirmar="Continuar igual"
          onConfirmar={() => void continuar(confirmarAjena)}
          onCerrar={() => setConfirmarAjena(null)}
        />
      )}

      {aCancelar && (
        <DialogoCancelarJornada
          descripcion={
            <>
              Jornada #{aCancelar.id} en {aCancelar.ubicacion.nombre}
              {aCancelar.usuarioId !== miId && <> (de {aCancelar.usuario.user})</>}, con {aCancelar.equiposCompletos} de{" "}
              {aCancelar.equiposTotal} equipos resueltos (completos o «no aplica»).
            </>
          }
          onConfirmar={(m) => void confirmarCancelacion(m)}
          onCerrar={() => setACancelar(null)}
          ocupado={cancelando}
          error={errorDialogo}
        />
      )}
    </section>
  );
}

/** "Guardado", "Guardando…" o "Sin conexión": estado del autoguardado. */
export function IndicadorGuardado({ estado }: { estado: Instantanea }) {
  const base = "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap";
  if (estado.estado === "sin_conexion") {
    return (
      <span role="status" className={`${base} bg-amber-50 border-amber-200 text-amber-700`} title={estado.mensaje ?? ""}>
        <CloudOff size={12} /> Sin conexión, se guardará al volver
      </span>
    );
  }
  if (estado.estado === "error") {
    return (
      <span role="status" className={`${base} bg-red-50 border-red-200 text-red-700 max-w-full whitespace-normal`}>
        <AlertTriangle size={12} className="shrink-0" /> {estado.mensaje ?? "No se pudo guardar"}
      </span>
    );
  }
  if (estado.estado === "guardando" || estado.estado === "pendiente") {
    return (
      <span role="status" className={`${base} bg-gray-50 border-gray-200 text-gray-500`}>
        <Loader2 size={12} className="animate-spin" /> Guardando…
      </span>
    );
  }
  return (
    <span role="status" className={`${base} bg-brand-50 border-brand-100 text-brand-700`}>
      <Check size={12} /> Guardado
    </span>
  );
}
