"use client";

// Importamos los componentes de sidebar y navbar
import React, { useState, useSyncExternalStore } from "react";
import { Sidebar } from "./Sidebar";
import { Navbar } from "./Navbar";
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
      {/* Sidebar */}
      <Sidebar isCollapsed={isCollapsed} toggleSidebar={toggleSidebar} />

      {/* Area de contenido principal - tamaño*/}
      <div 
        className={`flex-1 min-h-0 flex flex-col transition-all duration-300 ease-in-out ${
          isCollapsed ? "lg:ml-10" : "lg:ml-54"
        }`}
      >
        {/* Navbar */}
        <Navbar onToggleSidebar={toggleSidebar} />
        
        {/* Area de contenido principal */}
        <main className="flex-1 min-h-0 flex flex-col overflow-y-auto px-6 pb-2 pt-3 lg:px-10 lg:pb-2 lg:pt-4 animate-fade-in">
          {children}
        </main>

        {/* Footer */}
        <footer className="py-2.5 px-8 bg-white border-t border-gray-200/80 text-center text-xs text-gray-400">
          <p>© {new Date().getFullYear()} {BRAND.nombre} — {BRAND.descripcion}</p>
        </footer>
      </div>
    </div>
  );
};