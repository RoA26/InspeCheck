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
