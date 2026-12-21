"use client";

import { useAuthStore } from "@/store/authStore";
import { useRouter } from "next/navigation";
import { LogOut, User, ClipboardList, FileText, FileStack, ChevronRight, Calendar, Wrench, History } from "lucide-react";
import { useEffect, useState } from "react";
import JornadasAbiertas from "@/app/components/jornada/JornadasAbiertas";
import { BotonMenu } from "@/app/components/CajonMenu";
import type { JornadaAbierta } from "@/app/components/jornada/acciones";

export default function HomeMovilPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const role = useAuthStore((state) => state.role);
  const logout = useAuthStore((state) => state.logout);
  const authId = useAuthStore((state) => state.id);
  // Jornadas propias en progreso o pausadas (el admin ve también las de otros)
  const [abiertas, setAbiertas] = useState<JornadaAbierta[]>([]);
  const propias = abiertas.filter((j) => j.usuarioId === authId);
  const enCurso = propias.find((j) => j.estado === "en_progreso");
  const puedeInspeccionar = role === "admin" || role === "usuario";

  useEffect(() => {
    if (!authId) router.push("/login");
  }, [authId, router]);

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
      });
      if (res.ok) {
        logout();
        router.push("/login");
        router.refresh();
      }
    } catch (error) {
      console.error("Error al intentar cerrar sesión:", error);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
      {/* Header móvil - Compacto */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-4 py-2.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          {/* Menú completo de la aplicación (órdenes, códigos, configuración…) */}
          <BotonMenu className="-ml-2" />
          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-brand-500 to-indigo-600 flex items-center justify-center text-white border border-brand-200 shadow-xs shrink-0">
            <User size={18} />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-base font-extrabold text-slate-900 leading-tight truncate max-w-[150px]">
              {user || "Usuario"}
            </span>
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider leading-none">
              {role || "Operador"}
            </span>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-1 px-2.5 py-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all border border-transparent text-sm font-bold"
        >
          <LogOut size={16} />
          <span>Salir</span>
        </button>
      </header>

      {/* Contenido Principal */}
      <main className="flex-1 p-4 space-y-4 max-w-md mx-auto w-full">
        {/* Widget de Bienvenida/Estado */}
        <div className="bg-white p-4.5 rounded-xl border border-slate-100 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-base font-semibold text-slate-450">
              <Calendar size={15} />
              <span>{new Date().toLocaleDateString("es-ES", { weekday: 'long', day: 'numeric', month: 'short' })}</span>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${
              enCurso
                ? "bg-amber-50 border-amber-200 text-amber-700"
                : propias.length > 0
                  ? "bg-slate-50 border-slate-200 text-slate-600"
                  : "bg-green-50 border-green-200 text-green-700"
            }`}>
              {enCurso ? "Inspección en curso" : propias.length > 0 ? "Jornada pausada" : "Disponible"}
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-900 leading-tight">
              ¡Hola, {user || "bienvenido"}!
            </h2>
            <p className="text-base text-slate-500 leading-relaxed">
              {propias.length === 1
                ? `Tienes una jornada por retomar en ${propias[0].ubicacion.nombre}.`
                : propias.length > 1
                  ? `Tienes ${propias.length} jornadas por retomar.`
                  : "No tienes inspecciones activas en este momento."}
            </p>
          </div>
        </div>

        {puedeInspeccionar && (
          <JornadasAbiertas
            miId={authId}
            esAdmin={role === "admin"}
            onContinuar={(j) => router.push(`/movil/inspeccionMovil?jornada=${j.id}`)}
            onCargadas={setAbiertas}
            grande
          />
        )}

        {/* Acciones principales - Botones compactos y elegantes */}
        <div className="grid grid-cols-1 gap-3">
          {puedeInspeccionar && (
            <button
              onClick={() => router.push("/movil/inspeccionMovil")}
              className="w-full text-left bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-700 hover:to-indigo-700 text-white p-4.5 rounded-xl shadow-xs transition-all flex items-center justify-between group"
            >
              <div className="flex items-center gap-3.5">
                <span className="p-2 bg-white/10 rounded-lg inline-block backdrop-blur-md">
                  <ClipboardList size={20} className="text-white" />
                </span>
                <div className="space-y-0.5">
                  <h3 className="text-lg font-extrabold tracking-tight">
                    Nueva Inspección
                  </h3>
                  <p className="text-sm text-brand-100 max-w-[200px] truncate">
                    Registrar estado de equipos
                  </p>
                </div>
              </div>
              <ChevronRight size={20} className="text-white/80 group-hover:translate-x-0.5 transition-transform" />
            </button>
          )}

          {/* Card: Registrar Mantenimiento */}
          <button
            onClick={() => router.push("/movil/mantenimientoMovil")}
            className="w-full text-left bg-white border border-slate-100 hover:bg-slate-50 p-4.5 rounded-xl shadow-xs transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3.5">
              <span className="p-2 bg-brand-50 rounded-lg inline-block border border-brand-100">
                <Wrench size={20} className="text-brand-600" />
              </span>
              <div className="space-y-0.5">
                <h3 className="text-lg font-extrabold text-slate-800 tracking-tight">Registrar Mantenimiento</h3>
                <p className="text-sm text-slate-400">Intervenciones y salud de equipos</p>
              </div>
            </div>
            <ChevronRight size={20} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
          </button>

          {/* Card: Fichas PDF de los equipos (todos los roles) */}
          <button
            onClick={() => router.push("/movil/fichasMovil")}
            className="w-full text-left bg-white border border-slate-100 hover:bg-slate-50 p-4.5 rounded-xl shadow-xs transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3.5">
              <span className="p-2 bg-brand-50 rounded-lg inline-block border border-brand-100">
                <FileStack size={20} className="text-brand-600" />
              </span>
              <div className="space-y-0.5">
                <h3 className="text-lg font-extrabold text-slate-800 tracking-tight">Fichas de equipos</h3>
                <p className="text-sm text-slate-400">Ficha PDF con piezas, fallas y planos</p>
              </div>
            </div>
            <ChevronRight size={20} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
          </button>

          {/* Card: Historial de Inspecciones */}
          <button
            onClick={() => router.push("/movil/reportesMovil")}
            className="w-full text-left bg-white border border-slate-100 hover:bg-slate-50 p-4.5 rounded-xl shadow-xs transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3.5">
              <span className="p-2 bg-brand-50 rounded-lg inline-block border border-brand-100">
                <FileText size={20} className="text-brand-600" />
              </span>
              <div className="space-y-0.5">
                <h3 className="text-lg font-extrabold text-slate-800 tracking-tight">Historial de Inspecciones</h3>
                <p className="text-sm text-slate-400">Consultar jornadas anteriores</p>
              </div>
            </div>
            <ChevronRight size={20} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
          </button>

          {/* Card: Historial de Mantenimientos */}
          <button
            onClick={() => router.push("/movil/historialMantenimientoMovil")}
            className="w-full text-left bg-white border border-slate-100 hover:bg-slate-50 p-4.5 rounded-xl shadow-xs transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3.5">
              <span className="p-2 bg-brand-50 rounded-lg inline-block border border-brand-100">
                <History size={20} className="text-brand-600" />
              </span>
              <div className="space-y-0.5">
                <h3 className="text-lg font-extrabold text-slate-800 tracking-tight">Historial de Mantenimientos</h3>
                <p className="text-sm text-slate-400">Intervenciones y piezas registradas</p>
              </div>
            </div>
            <ChevronRight size={20} className="text-slate-400 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </main>
    </div>
  );
}