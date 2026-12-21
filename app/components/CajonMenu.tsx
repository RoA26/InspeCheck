"use client";
// Menú como cajón lateral para teléfono y tablet (por debajo de 1024 px).
// Se cierra al tocar fuera, con Esc o al elegir una entrada.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { BRAND } from "@/lib/brand";
import { Logo, Wordmark } from "./Logo";
import { ENTRADA_VISTA_MOVIL, seccionesDelRol, visible, type EntradaMenu } from "./navegacion";
import { useCerrarSesion } from "./useCerrarSesion";
import { iniciales } from "./Sidebar";

interface CajonMenuProps {
  abierto: boolean;
  onCerrar: () => void;
  /** Solo por debajo de 1024 px (en escritorio está el menú lateral) */
  soloMovil?: boolean;
}

function Entrada({ e, pathname, onCerrar }: { e: EntradaMenu; pathname: string; onCerrar: () => void }) {
  const Icono = e.icono;
  const activo = e.activo(pathname);
  return (
    <Link
      href={e.href}
      onClick={onCerrar}
      aria-current={activo ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors ${
        activo ? "bg-brand font-semibold text-brand-ink" : "text-gray-300 active:bg-graphite-800 hover:bg-graphite-900 hover:text-white"
      }`}
    >
      <Icono size={20} className="shrink-0" />
      <span className="truncate">{e.etiqueta}</span>
    </Link>
  );
}

export function CajonMenu({ abierto, onCerrar, soloMovil = true }: CajonMenuProps) {
  const pathname = usePathname();
  const role = useAuthStore((s) => s.role);
  const user = useAuthStore((s) => s.user);
  const cerrarSesion = useCerrarSesion();
  const botonCerrar = useRef<HTMLButtonElement>(null);
  const secciones = seccionesDelRol(role);

  useEffect(() => {
    if (!abierto) return;
    const previo = document.activeElement as HTMLElement | null;
    botonCerrar.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      document.body.style.overflow = overflow;
      previo?.focus?.();
    };
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  return (
    <div className={`fixed inset-0 z-[60] ${soloMovil ? "lg:hidden" : ""}`} role="dialog" aria-modal="true" aria-label="Menú">
      <div className="absolute inset-0 bg-black/50 animate-velo" onClick={onCerrar} />
      <aside className="animate-cajon absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col bg-graphite-950 shadow-2xl pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between border-b border-graphite-800 px-4 py-4">
          <Link href="/dashboard" onClick={onCerrar} className="flex items-center gap-2.5" aria-label={BRAND.nombre}>
            <Logo size={30} className="shrink-0" />
            <Wordmark className="text-lg text-white" />
          </Link>
          <button
            ref={botonCerrar}
            onClick={onCerrar}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 hover:bg-graphite-900 hover:text-white"
            aria-label="Cerrar menú"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
          {secciones.map((s, i) => (
            <div key={s.titulo} className={i > 0 ? "mt-4" : ""}>
              <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-graphite-400">{s.titulo}</div>
              <div className="space-y-1">
                {s.entradas.map((e) => (
                  <Entrada key={e.href} e={e} pathname={pathname} onCerrar={onCerrar} />
                ))}
              </div>
            </div>
          ))}
          {visible(ENTRADA_VISTA_MOVIL, role) && (
            <div className="mt-4 border-t border-graphite-800 pt-4">
              <Entrada e={ENTRADA_VISTA_MOVIL} pathname={pathname} onCerrar={onCerrar} />
            </div>
          )}
        </nav>

        <div className="flex items-center gap-3 border-t border-graphite-800 bg-graphite-900/60 px-4 py-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-graphite-800 text-xs font-bold text-brand ring-1 ring-brand/40">
            {iniciales(user)}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium text-white">{user}</span>
            <span className="text-[9px] uppercase tracking-tighter text-graphite-400">{role}</span>
          </div>
          <button
            onClick={() => void cerrarSesion()}
            className="flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-gray-400 hover:bg-red-500/10 hover:text-red-400"
          >
            <LogOut size={16} />
            Salir
          </button>
        </div>
      </aside>
    </div>
  );
}

/** Botón de hamburguesa con su cajón, para las cabeceras de la vista móvil. */
export function BotonMenu({ className = "" }: { className?: string }) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = useCallback(() => setAbierto(false), []);
  return (
    <>
      <button
        onClick={() => setAbierto(true)}
        className={`flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 ${className}`}
        aria-label="Abrir menú"
      >
        <Menu size={20} />
      </button>
      <CajonMenu abierto={abierto} onCerrar={cerrar} soloMovil={false} />
    </>
  );
}
