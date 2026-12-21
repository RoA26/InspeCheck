"use client";
// Menú lateral de escritorio (desde 1024 px). En pantallas más chicas el mismo
// menú se abre como cajón (CajonMenu) con el botón de hamburguesa.
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { BRAND } from "@/lib/brand";
import { Logo, Wordmark } from "./Logo";
import { seccionesDelRol, type EntradaMenu } from "./navegacion";

interface SidebarItemProps {
  entrada: EntradaMenu;
  active: boolean;
  isCollapsed: boolean;
}

const SidebarItem = ({ entrada, active, isCollapsed }: SidebarItemProps) => {
  const Icono = entrada.icono;
  return (
    <Link
      href={entrada.href}
      className={`flex items-center ${isCollapsed ? "justify-center px-0" : "px-4 gap-3"} py-3 rounded-lg transition-all duration-200 relative group ${
        active
          ? "bg-brand text-brand-ink font-semibold shadow-lg shadow-brand/20"
          : "text-gray-400 hover:bg-graphite-900 hover:text-white"
      }`}
    >
      <div className="shrink-0">
        <Icono size={22} />
      </div>
      {!isCollapsed ? (
        <span className="font-medium whitespace-nowrap overflow-hidden transition-all duration-300">{entrada.etiqueta}</span>
      ) : (
        /* Etiqueta desplegable al pasar el cursor cuando está contraído */
        <span className="absolute left-full ml-4 px-3 py-2 bg-graphite-900 text-white text-xs font-semibold rounded-md opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 whitespace-nowrap z-[100] shadow-xl border border-graphite-700">
          {entrada.etiqueta}
        </span>
      )}
    </Link>
  );
};

// Dos primeras letras del usuario para el avatar
export const iniciales = (nombre?: string | null) => (nombre ?? "").trim().slice(0, 2).toUpperCase() || "?";

interface SidebarProps {
  isCollapsed: boolean;
}

export const Sidebar = ({ isCollapsed }: SidebarProps) => {
  const pathname = usePathname();
  const role = useAuthStore((state) => state.role);
  const user = useAuthStore((state) => state.user);
  const secciones = seccionesDelRol(role);

  return (
    <aside
      className={`hidden lg:block fixed inset-y-0 left-0 z-40 bg-graphite-950 shadow-2xl transition-all duration-300 ease-in-out ${
        isCollapsed ? "w-14" : "w-[14.5rem]"
      }`}
    >
      <div className="flex flex-col h-full relative">
        {/* Logo / Brand */}
        <div className={`border-b border-graphite-800 flex items-center ${isCollapsed ? "justify-center py-6 px-0" : "p-6 gap-3"}`}>
          <Link href="/dashboard" className="flex items-center gap-2.5" aria-label={BRAND.nombre}>
            <Logo size={isCollapsed ? 28 : 32} className="shrink-0" />
            {!isCollapsed && <Wordmark className="text-xl text-white" />}
          </Link>
        </div>

        <nav className={`flex-1 overflow-y-auto overflow-x-hidden no-scrollbar ${isCollapsed ? "p-1" : "p-4"} space-y-2 flex flex-col`}>
          {secciones.map((seccion, i) => (
            <React.Fragment key={seccion.titulo}>
              {!isCollapsed && (
                <div className={`text-[10px] font-semibold text-graphite-400 uppercase tracking-widest px-4 ${i === 0 ? "mb-4" : "my-4"}`}>
                  {seccion.titulo}
                </div>
              )}
              {seccion.entradas.map((e) => (
                <SidebarItem key={e.href} entrada={e} active={e.activo(pathname)} isCollapsed={isCollapsed} />
              ))}
            </React.Fragment>
          ))}

          <div className="pt-4 mt-auto">
            <div className="border-t border-graphite-800 my-4"></div>
            {!isCollapsed && <p className="text-[10px] text-graphite-400 px-4 text-center">{BRAND.nombre} v1.0</p>}
          </div>
        </nav>

        {/* Perfil de usuario */}
        <div className={`p-4 border-t border-graphite-800 bg-graphite-900/60 flex items-center ${isCollapsed ? "justify-center px-2" : "gap-3"}`}>
          <div className="w-8 h-8 rounded-full bg-graphite-800 ring-1 ring-brand/40 flex items-center justify-center text-brand font-bold text-xs shrink-0">
            {iniciales(user)}
          </div>
          {!isCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-medium text-white truncate">{user}</span>
              <span className="text-[9px] text-graphite-400 uppercase tracking-tighter">{role}</span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
