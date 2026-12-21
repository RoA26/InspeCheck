"use client";
// Accesos rápidos en el teléfono (por debajo de 768 px): Inspección, Órdenes y
// Reportes, según el rol. El resto del menú está en el cajón.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { ACCESOS_RAPIDOS, visible } from "./navegacion";

export function BarraInferior() {
  const pathname = usePathname();
  const role = useAuthStore((s) => s.role);
  const accesos = ACCESOS_RAPIDOS.filter((a) => visible(a, role));
  if (accesos.length === 0) return null;

  return (
    <nav
      aria-label="Accesos rápidos"
      className="md:hidden shrink-0 border-t border-gray-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex">
        {accesos.map((a) => {
          const Icono = a.icono;
          const activo = a.activo(pathname);
          return (
            <li key={a.href} className="flex-1">
              <Link
                href={a.href}
                aria-current={activo ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  activo ? "text-brand-700" : "text-gray-500 active:text-graphite-900"
                }`}
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${activo ? "bg-brand-100" : ""}`}>
                  <Icono size={20} />
                </span>
                {a.etiqueta}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
