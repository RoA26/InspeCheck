"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Diálogo modal propio (no el confirm() del navegador): hoja inferior en móvil, centrado en escritorio. */
export function Dialogo({
  titulo,
  children,
  onCerrar,
  ocupado,
  ancho = "md",
}: {
  titulo: string;
  children: ReactNode;
  onCerrar: () => void;
  ocupado?: boolean;
  ancho?: "md" | "lg";
}) {
  const panel = useRef<HTMLDivElement>(null);
  const cerrar = useRef(onCerrar);
  const bloqueado = useRef(ocupado);
  useEffect(() => {
    cerrar.current = onCerrar;
    bloqueado.current = ocupado;
  });

  // Foco al abrir, Escape para cerrar y foco de vuelta al salir
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    (panel.current?.querySelector<HTMLElement>("[data-foco]") ?? panel.current?.querySelector<HTMLElement>("button"))?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !bloqueado.current) cerrar.current();
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      anterior?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={() => !ocupado && onCerrar()} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`relative z-10 w-full ${ancho === "lg" ? "sm:max-w-xl" : "sm:max-w-md"} bg-white rounded-t-2xl sm:rounded-2xl shadow-lg p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[92dvh] overflow-y-auto`}
      >
        <h2 className="text-lg font-bold text-gray-900">{titulo}</h2>
        {children}
      </div>
    </div>
  );
}

export function Botones({
  confirmar,
  onConfirmar,
  onCerrar,
  ocupado,
  peligro,
}: {
  confirmar: string;
  onConfirmar: () => void;
  onCerrar: () => void;
  ocupado?: boolean;
  peligro?: boolean;
}) {
  return (
    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
      <button
        type="button"
        onClick={onCerrar}
        disabled={ocupado}
        className="min-h-11 px-4 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
      >
        Volver
      </button>
      <button
        type="button"
        data-foco
        onClick={onConfirmar}
        disabled={ocupado}
        className={`min-h-11 px-4 rounded-xl text-sm font-bold text-white shadow-sm disabled:opacity-60 ${
          peligro ? "bg-red-600 hover:bg-red-700" : "bg-brand-600 hover:bg-brand-700"
        }`}
      >
        {ocupado ? "Un momento…" : confirmar}
      </button>
    </div>
  );
}

export function DialogoConfirmar({
  titulo,
  mensaje,
  confirmar,
  onConfirmar,
  onCerrar,
  ocupado,
  error,
  peligro,
}: {
  titulo: string;
  mensaje: ReactNode;
  confirmar: string;
  onConfirmar: () => void;
  onCerrar: () => void;
  ocupado?: boolean;
  error?: string;
  peligro?: boolean;
}) {
  return (
    <Dialogo titulo={titulo} onCerrar={onCerrar} ocupado={ocupado}>
      <div className="text-sm text-gray-600 space-y-2">{mensaje}</div>
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      <Botones confirmar={confirmar} onConfirmar={onConfirmar} onCerrar={onCerrar} ocupado={ocupado} peligro={peligro} />
    </Dialogo>
  );
}

export function DialogoCancelarJornada({
  descripcion,
  onConfirmar,
  onCerrar,
  ocupado,
  error,
}: {
  descripcion: ReactNode;
  onConfirmar: (motivo: string) => void;
  onCerrar: () => void;
  ocupado?: boolean;
  error?: string;
}) {
  const [motivo, setMotivo] = useState("");
  return (
    <Dialogo titulo="Cancelar jornada" onCerrar={onCerrar} ocupado={ocupado}>
      <div className="text-sm text-gray-600 space-y-2">
        <p>{descripcion}</p>
        <p>
          Quedará como <strong>cancelada</strong>: se verá en reportes con lo que ya se respondió, pero no contará
          en el dashboard ni se podrá retomar.
        </p>
      </div>
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-gray-500">Motivo (opcional)</span>
        <textarea
          data-foco
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="Ej.: lluvia, equipo fuera de servicio, se repetirá mañana"
          className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-400 resize-none"
        />
      </label>
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      <Botones confirmar="Cancelar jornada" onConfirmar={() => onConfirmar(motivo)} onCerrar={onCerrar} ocupado={ocupado} peligro />
    </Dialogo>
  );
}

/** Motivo obligatorio para marcar un equipo como «no aplica» en la jornada. */
export function DialogoNoAplica({
  codigo,
  onConfirmar,
  onCerrar,
  ocupado,
  error,
}: {
  codigo: string;
  onConfirmar: (motivo: string) => void;
  onCerrar: () => void;
  ocupado?: boolean;
  error?: string;
}) {
  const [motivo, setMotivo] = useState("");
  const [intento, setIntento] = useState(false);
  const vacio = !motivo.trim();
  return (
    <Dialogo titulo={`${codigo}: no aplica`} onCerrar={onCerrar} ocupado={ocupado}>
      <div className="text-sm text-gray-600 space-y-2">
        <p>
          El equipo cuenta como resuelto para finalizar la jornada, pero <strong>no como inspección</strong>: no
          entra en el dashboard ni en el Excel. Lo que ya se haya respondido se conserva.
        </p>
        <p>Si después lo respondes, la marca se quita sola.</p>
      </div>
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-gray-500">Motivo</span>
        <textarea
          data-foco
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="Ej.: fuera de servicio, sin acceso, en reparación"
          className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 resize-none"
        />
        {intento && vacio && <span className="text-xs text-red-600">Escribe el motivo.</span>}
      </label>
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      <Botones
        confirmar="Marcar no aplica"
        onConfirmar={() => {
          setIntento(true);
          if (!vacio) onConfirmar(motivo.trim());
        }}
        onCerrar={onCerrar}
        ocupado={ocupado}
      />
    </Dialogo>
  );
}
