"use client";
// Componente Sidebar
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  MapPin,
  Factory,
  Shapes,
  FileText,
  UserCog,
  ClipboardList,
  ClipboardCheck,
  Wrench,
  LayoutDashboard,
  Tags,
  ShoppingCart
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { BRAND } from "@/lib/brand";
import { Logo, Wordmark } from "./Logo";

// Interface para las propiedades del item de la barra lateral
interface SidebarItemProps {
  href: string;
  icon: React.ReactNode;
  label: string;
  active: boolean;
  isCollapsed: boolean;
}

// Componente para los items de la barra lateral
const SidebarItem = ({ href, icon, label, active, isCollapsed }: SidebarItemProps) => (
  <Link
    href={href}
    className={`flex items-center ${isCollapsed ? "justify-center px-0" : "px-4 gap-3"} py-3 rounded-lg transition-all duration-200 relative group ${
      active 
        ? "bg-brand text-brand-ink font-semibold shadow-lg shadow-brand/20"
        : "text-gray-400 hover:bg-graphite-900 hover:text-white"
    }`}
  >
    <div className="shrink-0">{icon}</div>
    
    {/* Lógica de etiquetas */}
    {!isCollapsed ? (
      <span className="font-medium whitespace-nowrap overflow-hidden transition-all duration-300">
        {label}
      </span>
    ) : (
      /* Etiqueta desplegable al pasar el cursor cuando está contraído */
      <span className="absolute left-full ml-4 px-3 py-2 bg-graphite-900 text-white text-xs font-semibold rounded-md opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 whitespace-nowrap z-[100] shadow-xl border border-graphite-700">
        {label}
      </span>
    )}  
  </Link>
);

// Dos primeras letras del usuario para el avatar
const iniciales = (nombre?: string | null) =>
  (nombre ?? "").trim().slice(0, 2).toUpperCase() || "?";

// Interface para las propiedades del sidebar
interface SidebarProps {
  isCollapsed: boolean;
  toggleSidebar: () => void;
}

// Componente Sidebar
export const Sidebar = ({ isCollapsed, toggleSidebar }: SidebarProps) => {
  const pathname = usePathname();
  const role = useAuthStore((state) => state.role);
  const user = useAuthStore((state) => state.user);

  return (
    <>
      <aside 
        className={`fixed inset-y-0 left-0 z-40 bg-graphite-950 shadow-2xl transition-all duration-300 ease-in-out lg:translate-x-0 ${
          isCollapsed ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${isCollapsed ? "w-14" : "w-[14.5rem]"}`}
      >
        <div className="flex flex-col h-full relative">

          {/* Logo / Brand */}
          <div className={`border-b border-graphite-800 flex items-center ${isCollapsed ? "justify-center py-6 px-0" : "p-6 gap-3"}`}>
            <Link href="/dashboard" className="flex items-center gap-2.5" aria-label={BRAND.nombre}>
              <Logo size={isCollapsed ? 28 : 32} className="shrink-0" />
              {!isCollapsed && <Wordmark className="text-xl text-white" />}
            </Link>
          </div>

          {/* Barra de navegación */}
          <nav className={`flex-1 overflow-y-auto overflow-x-hidden no-scrollbar ${isCollapsed ? "p-1" : "p-4"} space-y-2 flex flex-col`}>

            {/* --- Sección: Menú Principal --- */}
            {!isCollapsed && (
              <div className="text-[10px] font-semibold text-graphite-400 uppercase tracking-widest mb-4 px-4">
                Menú Principal
              </div>
            )}

            {/* Dashboard: todos los roles con sesión */}
            {role && (
              <SidebarItem
                href="/dashboard"
                icon={<LayoutDashboard size={22} />}
                label="Dashboard"
                active={pathname === "/dashboard"}
                isCollapsed={isCollapsed}
              />
            )}

            {/* Inspección: admin, usuario */}
            {(role === "admin" || role === "usuario") && (
              <SidebarItem
                href="/inspeccion"
                icon={<ClipboardCheck size={22} />}
                label="Inspección"
                active={pathname === "/inspeccion"}
                isCollapsed={isCollapsed}
              />
            )}

            {/* Mantenimiento: admin, usuario */}
            {(role === "admin" || role === "usuario") && (
              <SidebarItem
                href="/mantenimiento"
                icon={<Wrench size={22} />}
                label="Mantenimiento"
                active={pathname === "/mantenimiento"}
                isCollapsed={isCollapsed}
              />
            )}

            {/* ubicaciones: solo admin */}
            {(role === "admin" || role === "usuario") && (
              <SidebarItem
                href="/ubicaciones"
                icon={<MapPin size={22} />}
                label="Ubicaciones"
                active={pathname === "/ubicaciones"}
                isCollapsed={isCollapsed}
              />
            )}

            {/* equipos: solo admin */}
            {(role === "admin" || role === "usuario") && (
              <SidebarItem
                href="/equipos"
                icon={<Factory size={22} />}
                label="Equipos"
                active={pathname.startsWith("/equipos")}
                isCollapsed={isCollapsed}
              />
            )}

            {/* checklist: admin, usuario */}
            {(role === "admin" || role === "usuario") && (
              <SidebarItem
                href="/checklist"
                icon={<ClipboardList size={22} />}
                label="Checklist"
                active={pathname === "/checklist"}
                isCollapsed={isCollapsed}
              />
            )}

            {/* --- Sección: Reportes --- */}
            {(role === "admin" || role === "usuario" || role === "ingeniero") && !isCollapsed && (
              <div className="text-[10px] font-semibold text-graphite-400 uppercase tracking-widest my-4 px-4">
                Reportes
              </div>
            )}

            {/* Reportes: admin, usuario */}
            {(role === "admin" || role === "usuario") && (
              <SidebarItem
                href="/reportes"
                icon={<FileText size={22} />}
                label="Reportes"
                active={pathname === "/reportes"}
                isCollapsed={isCollapsed}
              />
            )}

            {/* Órdenes de compra: admin e ingeniero las gestionan, usuario solo las ve */}
            {(role === "admin" || role === "usuario" || role === "ingeniero") && (
              <SidebarItem
                href="/ordenes-compra"
                icon={<ShoppingCart size={22} />}
                label="Órdenes"
                active={pathname.startsWith("/ordenes-compra")}
                isCollapsed={isCollapsed}
              />
            )}
            
            {/* --- Sección: Otros --- */}
            {role === "admin" && !isCollapsed && (
              <div className="text-[10px] font-semibold text-graphite-400 uppercase tracking-widest my-4 px-4">
                Otros
              </div>
            )}

            {/* Tipos de equipo y modelos: solo admin */}
            {role === "admin" && (
              <SidebarItem
                href="/configuracion/tipos-equipo"
                icon={<Shapes size={22} />}
                label="Tipos de equipo"
                active={pathname.startsWith("/configuracion") && !pathname.startsWith("/configuracion/catalogos-codigos")}
                isCollapsed={isCollapsed}
              />
            )}

            {/* Códigos de piezas por cliente/proveedor: solo admin */}
            {role === "admin" && (
              <SidebarItem
                href="/configuracion/catalogos-codigos"
                icon={<Tags size={22} />}
                label="Códigos"
                active={pathname.startsWith("/configuracion/catalogos-codigos")}
                isCollapsed={isCollapsed}
              />
            )}

            {/* Usuario Config: solo admin*/}
            {(role === "admin") && (
              <SidebarItem
                href="/usuario"
                icon={<UserCog size={22} />}
                label="Usuario Config"
                active={pathname === "/usuario"}
                isCollapsed={isCollapsed}
              />
            )}


            <div className="pt-4 mt-auto">
              <div className="border-t border-graphite-800 my-4"></div>
              {!isCollapsed && (
                <p className="text-[10px] text-graphite-400 px-4 text-center">{BRAND.nombre} v1.0</p>
              )}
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
    </>
  );
};