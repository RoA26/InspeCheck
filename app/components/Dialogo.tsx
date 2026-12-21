"use client";
// Diálogo común: en el teléfono (por debajo de 640 px) ocupa toda la pantalla;
// desde 640 px es una ventana centrada. La cabecera y el pie (los botones)
// quedan fijos y solo se desplaza el contenido. Esc y el velo lo cierran,
// salvo mientras se guarda (bloqueado).
//
//   <Dialogo titulo="…" onCerrar={…} onSubmit={…}>
//     <CuerpoDialogo>…campos…</CuerpoDialogo>
//     <PieDialogo>…botones…</PieDialogo>
//   </Dialogo>
import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";

const ANCHOS = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
  "4xl": "sm:max-w-4xl",
  "5xl": "sm:max-w-5xl",
  "6xl": "sm:max-w-6xl",
} as const;

// Diálogos abiertos, el último arriba: solo ese responde a Esc
const pila: symbol[] = [];

interface DialogoProps {
  onCerrar: () => void;
  titulo: ReactNode;
  descripcion?: ReactNode;
  icono?: ReactNode;
  /** Botones extra en la cabecera, junto a la X */
  acciones?: ReactNode;
  children: ReactNode;
  ancho?: keyof typeof ANCHOS;
  /** Si se da, el panel es un <form> y el pie puede llevar botones submit */
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  /** Mientras se guarda: ni Esc, ni el velo, ni la X cierran */
  bloqueado?: boolean;
  /** false: ventana chica centrada también en el teléfono (avisos breves) */
  pantallaCompleta?: boolean;
  /** Alto fijo en escritorio para contenidos largos (por defecto se ajusta) */
  altoFijo?: boolean;
  /** Por encima de otro diálogo */
  encima?: boolean;
}

export default function Dialogo({
  onCerrar,
  titulo,
  descripcion,
  icono,
  acciones,
  children,
  ancho = "md",
  onSubmit,
  bloqueado = false,
  pantallaCompleta = true,
  altoFijo = false,
  encima = false,
}: DialogoProps) {
  const idTitulo = useId();
  const panel = useRef<HTMLElement>(null);
  const cerrar = useRef(onCerrar);
  const bloqueo = useRef(bloqueado);
  useEffect(() => {
    cerrar.current = onCerrar;
    bloqueo.current = bloqueado;
  });

  // Foco inicial, Esc y página de fondo quieta (una sola vez al abrir)
  useEffect(() => {
    const yo = Symbol("dialogo");
    pila.push(yo);
    const previo = document.activeElement as HTMLElement | null;
    const primero = panel.current?.querySelector<HTMLElement>(
      "[autofocus], input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])",
    );
    // En el teléfono no se abre el teclado solo: el foco va al panel
    if (primero && window.matchMedia("(min-width: 640px)").matches) primero.focus();
    else panel.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !bloqueo.current && pila[pila.length - 1] === yo) {
        cerrar.current();
      }
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      pila.splice(pila.indexOf(yo), 1);
      document.body.style.overflow = overflow;
      previo?.focus?.();
    };
  }, []);

  const clasesPanel = `relative z-10 flex w-full flex-col overflow-hidden bg-white shadow-2xl outline-none animate-dialogo ${ANCHOS[ancho]} ${
    pantallaCompleta
      ? `h-full sm:rounded-2xl ${altoFijo ? "sm:h-[85dvh]" : "sm:h-auto sm:max-h-[90dvh]"}`
      : `max-h-[90dvh] rounded-2xl ${altoFijo ? "sm:h-[85dvh]" : ""}`
  }`;

  const contenido = (
    <>
      <header className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 px-4 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:px-6 sm:py-4">
        <div className="flex min-w-0 items-start gap-2.5">
          {icono && <div className="mt-0.5 shrink-0">{icono}</div>}
          <div className="min-w-0">
            <h2 id={idTitulo} className="text-lg font-bold leading-snug text-gray-900">
              {titulo}
            </h2>
            {descripcion && <div className="mt-0.5 text-sm text-gray-500">{descripcion}</div>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
        {acciones}
        <button
          type="button"
          onClick={() => !bloqueado && onCerrar()}
          disabled={bloqueado}
          className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 disabled:opacity-40"
          aria-label="Cerrar"
        >
          <X size={18} />
        </button>
        </div>
      </header>

      {children}
    </>
  );

  return (
    <div
      className={`fixed inset-0 ${encima ? "z-[70]" : "z-50"} flex items-center justify-center ${pantallaCompleta ? "sm:p-4" : "p-4"}`}
    >
      <div className="animate-velo absolute inset-0 bg-black/45" onClick={() => !bloqueado && onCerrar()} />
      {onSubmit ? (
        <form
          ref={(el) => {
            panel.current = el;
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={idTitulo}
          tabIndex={-1}
          onSubmit={onSubmit}
          className={clasesPanel}
        >
          {contenido}
        </form>
      ) : (
        <section
          ref={(el) => {
            panel.current = el;
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={idTitulo}
          tabIndex={-1}
          className={clasesPanel}
        >
          {contenido}
        </section>
      )}
    </div>
  );
}

/** Contenido del diálogo: es lo único que se desplaza. */
export function CuerpoDialogo({ children, className = "px-4 py-4 sm:px-6" }: { children: ReactNode; className?: string }) {
  return <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${className}`}>{children}</div>;
}

/** Pie con los botones: queda fijo abajo (en el teléfono, sobre la barra del sistema). */
export function PieDialogo({ children, className = "justify-end" }: { children: ReactNode; className?: string }) {
  return (
    <footer
      className={`flex shrink-0 flex-wrap items-center gap-2 border-t border-gray-100 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 ${className}`}
    >
      {children}
    </footer>
  );
}
