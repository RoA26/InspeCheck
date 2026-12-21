"use client";

// Importamos los componentes de sidebar y navbar
import React, { useCallback, useState, useSyncExternalStore } from "react";
import { Sidebar } from "./Sidebar";
import { Navbar } from "./Navbar";
import { CajonMenu } from "./CajonMenu";
import { BarraInferior } from "./BarraInferior";
import { usePathname } from "next/navigation";
import { BRAND } from "@/lib/brand";

const CLAVE_SIDEBAR = "sidebar-collapsed";
const sinSuscripcion = () => () => {};

// Interfaz para las propiedades del layout wrapper
export const LayoutWrapper = ({ children }: { children: React.ReactNode }) => {
  // Preferencia guardada (en el servidor no hay localStorage: se asume desplegado)
  const guardado = useSyncExternalStore(
    sinSuscripcion,
    () => localStorage.getItem(CLAVE_SIDEBAR) === "true",
    () => false
  );
  // Cambio hecho en esta sesión; mientras no lo haya, manda lo guardado
  const [elegido, setElegido] = useState<boolean | null>(null);
  const isCollapsed = elegido ?? guardado;
  const pathname = usePathname();
  // Cajón del menú en teléfono y tablet
  const [cajonAbierto, setCajonAbierto] = useState(false);
  const cerrarCajon = useCallback(() => setCajonAbierto(false), []);

  // Función para alternar el sidebar y guardar en localStorage
  const toggleSidebar = () => {
    const next = !isCollapsed;
    localStorage.setItem(CLAVE_SIDEBAR, JSON.stringify(next));
    setElegido(next);
  };

  // Si estamos en la página de login, rutas móviles o vistas para imprimir, no renderizamos la barra lateral, superior ni footer
  const isNoLayoutPage =
    pathname === "/login" || pathname.startsWith("/movil") || pathname.endsWith("/imprimir");

  if (isNoLayoutPage) {
    return (
      <div className="min-h-screen bg-[#f5f6f8] flex flex-col">
        <main className="flex-1">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="h-dvh max-h-dvh min-h-0 bg-[#f5f6f8] flex overflow-hidden">
      {/* Menú lateral (escritorio) y cajón (teléfono y tablet) */}
      <Sidebar isCollapsed={isCollapsed} />
      <CajonMenu abierto={cajonAbierto} onCerrar={cerrarCajon} />

      {/* Columna del contenido. min-w-0: una tabla ancha se desplaza dentro de
          su caja y no ensancha la página (si no, la barra superior se sale). */}
      <div
        className={`flex-1 min-w-0 min-h-0 flex flex-col transition-all duration-300 ease-in-out ${
          isCollapsed ? "lg:ml-10" : "lg:ml-54"
        }`}
      >
        <Navbar onToggleSidebar={toggleSidebar} onAbrirMenu={() => setCajonAbierto(true)} />

        <main className="flex-1 min-h-0 min-w-0 flex flex-col overflow-y-auto px-4 pb-4 pt-3 sm:px-6 lg:px-10 lg:pb-2 lg:pt-4">
          {children}
        </main>

        {/* Footer (en el teléfono su lugar lo ocupan los accesos rápidos) */}
        <footer className="hidden md:block py-2.5 px-8 bg-white border-t border-gray-200/80 text-center text-xs text-gray-400">
          <p>© {new Date().getFullYear()} {BRAND.nombre} — {BRAND.descripcion}</p>
        </footer>

        <BarraInferior />
      </div>
    </div>
  );
};
