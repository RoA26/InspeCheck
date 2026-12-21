"use client";

import { User, Menu, LogOut } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useCerrarSesion } from "./useCerrarSesion";

interface NavbarProps {
  /** Contrae o expande el menú lateral (escritorio) */
  onToggleSidebar: () => void;
  /** Abre el menú como cajón (teléfono y tablet) */
  onAbrirMenu: () => void;
}

export const Navbar = ({ onToggleSidebar, onAbrirMenu }: NavbarProps) => {
  const role = useAuthStore((state) => state.role);
  const user = useAuthStore((state) => state.user);
  const cerrarSesion = useCerrarSesion();

  return (
    <header className="h-14 md:h-16 shrink-0 bg-white/90 backdrop-blur border-b border-gray-200/80 sticky top-0 z-20 px-2 sm:px-4 lg:px-8 flex items-center justify-between gap-2 shadow-sm pt-[env(safe-area-inset-top)] box-content">
      <div className="flex items-center gap-4">
        {/* Teléfono y tablet: abre el cajón */}
        <button
          onClick={onAbrirMenu}
          className="lg:hidden flex h-10 w-10 items-center justify-center text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Abrir menú"
        >
          <Menu size={22} />
        </button>
        {/* Escritorio: contrae o expande el menú lateral */}
        <button
          onClick={onToggleSidebar}
          className="hidden lg:flex p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
          title="Alternar Sidebar"
          aria-label="Contraer o expandir el menú"
        >
          <Menu size={20} />
        </button>
      </div>

      {/* Lado Derecho */}
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        <div className="flex items-center gap-3 pl-2 p-1.5 rounded-xl min-w-0">
          <div className="text-right hidden sm:block min-w-0">
            <p className="text-sm font-semibold text-gray-800 leading-none truncate">{user}</p>
            <p className="text-[10px] text-gray-400 mt-1 uppercase font-bold tracking-tight">{role}</p>
          </div>
          <div className="w-9 h-9 md:w-10 md:h-10 shrink-0 rounded-full bg-graphite-950 flex items-center justify-center text-brand ring-2 ring-brand/30">
            <User size={18} />
          </div>
        </div>

        <div className="h-8 w-px bg-gray-200 mx-1"></div>

        <button
          onClick={() => void cerrarSesion()}
          className="p-2.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
        >
          <LogOut size={20} />
          <span className="text-xs font-semibold hidden md:block">Salir</span>
        </button>
      </div>
    </header>
  );
};
