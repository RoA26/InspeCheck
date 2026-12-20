"use client";
// Componente Sidebar
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  MapPin,
  Helicopter,
  FileText,
  UserCog,
  Laptop,
  ClipboardList,
  ClipboardCheck,
  Wrench
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { userInfo } from "node:os";
import { BRAND } from "@/lib/brand";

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
        ? "bg-blue-600 text-white shadow-md" 
        : "text-gray-400 hover:bg-gray-800 hover:text-white"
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
      <span className="absolute left-full ml-4 px-3 py-2 bg-gray-900 text-white text-xs font-semibold rounded-md opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 whitespace-nowrap z-[100] shadow-xl border border-gray-700">
        {label}
      </span>
    )}  
  </Link>
);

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
        className={`fixed inset-y-0 left-0 z-40 bg-[#1a202c] shadow-2xl transition-all duration-300 ease-in-out lg:translate-x-0 ${
          isCollapsed ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${isCollapsed ? "w-14" : "w-[14.5rem]"}`}
      >
        <div className="flex flex-col h-full relative">

          {/* Logo / Brand */}
          <div className={`border-b border-gray-700 flex items-center ${isCollapsed ? "justify-center py-6 px-0" : "p-6 gap-3"}`}>
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="bg-blue-500 p-2 rounded-lg shrink-0">
                <Laptop className="text-white" size={24} />
              </div>
              {!isCollapsed && (
                <span className="text-xl font-bold text-white tracking-tight">
                  {BRAND.nombre}
                </span>
              )}
            </Link>
          </div>

          {/* Barra de navegación */}
          <nav className={`flex-1 overflow-y-auto overflow-x-hidden no-scrollbar ${isCollapsed ? "p-1" : "p-4"} space-y-2 flex flex-col`}>

            {/* --- Sección: Menú Principal --- */}
            {!isCollapsed && (
              <div className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest mb-4 px-4">
                Menú Principal
              </div>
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

            {/* cañones: solo admin */}
            {(role === "admin" || role === "usuario") && (
              <SidebarItem
                href="/canones"
                icon={<Helicopter size={22} />}
                label="Cañones"
                active={pathname === "/canones"}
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
            {(role === "admin" || role === "usuario") && !isCollapsed && (
              <div className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest my-4 px-4">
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
            
            {/* --- Sección: Otros --- */}
            {role === "admin" && !isCollapsed && (
              <div className="text-[10px] font-semibold text-gray-500 uppercase tracking-widest my-4 px-4">
                Otros
              </div>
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
              <div className="border-t border-gray-700 my-4 opacity-50"></div>
              {!isCollapsed && (
                <p className="text-[10px] text-gray-500 italic px-4 text-center">CheckList Diario v1.0</p>
              )}
            </div>
          </nav>

          {/* Perfil de usuario */}
          <div className={`p-4 border-t border-gray-700 bg-gray-900/50 flex items-center ${isCollapsed ? "justify-center px-2" : "gap-3"}`}>
            <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-inner">
              SL
            </div>
            {!isCollapsed && (
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-medium text-white truncate">{user}</span>
                <span className="text-[9px] text-gray-400 uppercase tracking-tighter">{role}</span>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};