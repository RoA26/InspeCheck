const ESTILOS: Record<string, { texto: string; clase: string }> = {
  finalizado: { texto: "Finalizada", clase: "bg-green-50 border-green-200 text-green-700" },
  en_progreso: { texto: "En progreso", clase: "bg-amber-50 border-amber-200 text-amber-700" },
  pausada: { texto: "Pausada", clase: "bg-gray-50 border-gray-200 text-gray-600" },
  cancelada: { texto: "Cancelada", clase: "bg-gray-100 border-gray-300 text-gray-500" },
};

/** Etiqueta del estado de una jornada (reportes en escritorio y móvil). */
export function EstadoJornada({ estado, className = "" }: { estado: string; className?: string }) {
  const e = ESTILOS[estado] ?? ESTILOS.en_progreso;
  return (
    <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap ${e.clase} ${className}`}>
      {e.texto}
    </span>
  );
}

/** Quién canceló la jornada y por qué (si se canceló). */
export function DetalleCancelacion({
  jornada,
}: {
  jornada: { estado: string; motivoCancelacion?: string | null; canceladaPor?: { user: string } | null; horaFin?: string | null };
}) {
  if (jornada.estado !== "cancelada") return null;
  return (
    <div className="border-t border-gray-200/60 pt-2.5">
      <span className="text-xs font-bold text-gray-400 uppercase">Jornada cancelada</span>
      <p className="text-sm text-gray-600 leading-relaxed mt-0.5">
        {jornada.canceladaPor ? <>Cancelada por <strong>{jornada.canceladaPor.user}</strong></> : "Cancelada"}
        {jornada.horaFin &&
          ` (${new Date(jornada.horaFin).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })})`}
        . {jornada.motivoCancelacion ? <>Motivo: {jornada.motivoCancelacion}</> : "Sin motivo indicado."}
      </p>
      <p className="text-xs text-gray-400 mt-1">No cuenta en el dashboard; lo respondido se conserva aquí.</p>
    </div>
  );
}

/** Marca de una inspección guardada a medias por el autoguardado. */
export function MarcaIncompleta() {
  return (
    <span
      className="inline-block px-1.5 py-0.5 rounded border border-amber-200 bg-amber-50 text-[11px] font-bold text-amber-700 uppercase"
      title="Autoguardado a medias: no cuenta en el dashboard ni sale en el Excel"
    >
      Incompleta
    </span>
  );
}

/** Marca de un equipo que no se inspeccionó en la jornada («no aplica»), con su motivo. */
export function MarcaNoAplica({ motivo }: { motivo?: string | null }) {
  return (
    <>
      <span
        className="inline-block px-1.5 py-0.5 rounded border border-slate-300 bg-slate-100 text-[11px] font-bold text-graphite-700 uppercase"
        title="No se inspeccionó en esta jornada: no cuenta en el dashboard ni sale en el Excel"
      >
        No aplica
      </span>
      {motivo && <span className="ml-1.5 text-xs font-medium text-gray-500 break-words">{motivo}</span>}
    </>
  );
}

/** Aviso sobre el checklist de un equipo marcado «no aplica» en la jornada. */
export function AvisoNoAplica({ motivo, onQuitar }: { motivo?: string; onQuitar: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-graphite-700">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Marcado como «no aplica»</p>
        {motivo && <p className="text-xs text-gray-600 break-words">Motivo: {motivo}</p>}
        <p className="text-xs text-gray-500">Si respondes el checklist, la marca se quita sola.</p>
      </div>
      <button
        type="button"
        onClick={onQuitar}
        className="min-h-9 shrink-0 rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50"
      >
        Quitar «no aplica»
      </button>
    </div>
  );
}

/** Equipos que faltan para finalizar, cada uno con un botón para ir a él. */
export function ListaFaltantes<T extends { id: number; codigo: string }>({
  faltantes,
  equipos,
  onIr,
}: {
  faltantes: T[];
  equipos: T[];
  onIr: (idx: number) => void;
}) {
  if (faltantes.length === 0) return null;
  const MAX = 24;
  return (
    <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
      <p className="font-semibold">
        {faltantes.length === 1 ? "Falta 1 equipo" : `Faltan ${faltantes.length} equipos`} por inspeccionar o marcar «no aplica»:
      </p>
      <div className="flex flex-wrap gap-1.5">
        {faltantes.slice(0, MAX).map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => onIr(equipos.indexOf(e))}
            className="min-h-8 rounded-lg border border-amber-300 bg-white px-2.5 font-bold text-amber-800 hover:bg-amber-100"
          >
            {e.codigo}
          </button>
        ))}
        {faltantes.length > MAX && <span className="self-center">y {faltantes.length - MAX} más</span>}
      </div>
    </div>
  );
}
