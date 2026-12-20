"use client";

import { Bell, Search, User, Menu, LogOut, AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";


// Interfaz para las propiedades de la barra de navegación
interface NavbarProps {
  onToggleSidebar: () => void;
}

// Componente de la barra de navegación
export const Navbar = ({ onToggleSidebar }: NavbarProps) => {
  const router = useRouter();
  // AuthStore
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);


  // Función para cerrar sesión
  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (res.ok) {
        // Borrar las variables del local Storage de Zustand
        logout();
        // Redirigir al login
        router.push("/login");
        router.refresh();
      }
    } catch (error) {
      console.error("Error al intentar cerrar sesión:", error);
    }
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 sticky top-0 z-20 px-4 lg:px-8 flex items-center justify-between shadow-sm">
      <div className="flex items-center gap-4">
        {/* Botón de alternancia para escritorio */}
        <button
          onClick={onToggleSidebar}
          className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
          title="Alternar Sidebar"
        >
          <Menu size={20} />
        </button>
      </div>

      {/* Lado Derecho */}
      <div className="flex items-center gap-4">

        {/* Usuario */}
        <div className="flex items-center gap-3 pl-2 cursor-pointer hover:bg-gray-50 p-1.5 rounded-xl transition-colors">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-gray-800 leading-none">
              {user}
            </p>
            <p className="text-[10px] text-gray-400 mt-1 uppercase font-bold tracking-tight">
              {role}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-500 to-blue-600 flex items-center justify-center text-white border border-blue-200 shadow-sm">
            <User size={20} />
          </div>
        </div>

        {/* Separador vertical */}
        <div className="h-8 w-px bg-gray-200 mx-1"></div>

        {/* Botón de Cerrar Sesión */}
        <button
          onClick={handleLogout}
          className="p-2.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          title="Cerrar sesión"
        >
          <LogOut size={20} />
          <span className="text-xs font-semibold hidden md:block">Salir</span>
        </button>
      </div>
    </header>
  );
};
