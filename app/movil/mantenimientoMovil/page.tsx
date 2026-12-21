"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Wrench,
  ChevronLeft,
  Calendar,
  AlertTriangle,
  Info,
  Layers,
  Sparkles,
  CheckCircle,
  FileText,
  User,
  Clock
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";

type Ubicacion = {
  id: number;
  nombre: string;
};

type Equipo = {
  id: number;
  codigo: string;
  modeloId: number;
  ubicacionId: number;
  modelo: { nombre: string };
  ubicacion: { nombre: string };
};

type InstalledPart = {
  id: number;
  piezaId: number;
  nombre: string;
  codigoParte: string;
  itemNumero: number | null;
  fechaInstalacion: string;
  duracionDias: number;
  diasTranscurridos: number;
  diasRestantes: number;
  porcentajeUso: number;
  estadoSalud: "correcto" | "advertencia" | "critico";
};

export default function MantenimientoMovilPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const userId = useAuthStore((state) => state.id) || 1;

  // Estados de datos
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [piezas, setPiezas] = useState<InstalledPart[]>([]);

  // Selección del formulario
  const [selUbicacionId, setSelUbicacionId] = useState<string>("");
  const [selEquipoId, setSelEquipoId] = useState<string>("");
  const [maintTipo, setMaintTipo] = useState<string>("preventivo");
  const [maintFecha, setMaintFecha] = useState<string>(new Date().toISOString().split("T")[0]);
  const [maintObservacion, setMaintObservacion] = useState<string>("");
  const [maintAcciones, setMaintAcciones] = useState<Record<number, { accion: string; observacion: string }>>({});

  // Estados UI
  const [cargandoUbs, setCargandoUbs] = useState(true);
  const [cargandoPiezas, setCargandoPiezas] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Cargar ubicaciones y equipos al montar
  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const [resUbs, resEquipos] = await Promise.all([
          fetch("/api/ubicaciones"),
          fetch("/api/equipos")
        ]);
        
        if (resUbs.ok) {
          const dataUbs = await resUbs.json();
          setUbicaciones(dataUbs.filter((u: any) => u.activo));
        }
        if (resEquipos.ok) {
          const dataCan = await resEquipos.json();
          setEquipos(dataCan.equipos || dataCan || []);
        }
      } catch (err) {
        console.error(err);
        showToast("Error al conectar con el servidor", "error");
      } finally {
        setCargandoUbs(false);
      }
    };
    cargarDatos();
  }, []);

  // Filtrar equipos por ubicación seleccionada
  const equiposFiltrados = useMemo(() => {
    if (!selUbicacionId) return [];
    return equipos.filter((c) => c.ubicacionId === Number(selUbicacionId));
  }, [equipos, selUbicacionId]);

  // Cargar piezas al seleccionar equipo
  useEffect(() => {
    if (selEquipoId) {
      cargarPiezasParaMantenimiento(Number(selEquipoId));
    } else {
      setPiezas([]);
      setMaintAcciones({});
    }
  }, [selEquipoId]);

  // Resetear equipo cuando cambia ubicación
  useEffect(() => {
    setSelEquipoId("");
  }, [selUbicacionId]);

  const cargarPiezasParaMantenimiento = async (equipoId: number) => {
    setCargandoPiezas(true);
    try {
      const res = await fetch(`/api/equipos/${equipoId}/piezas`);
      if (res.ok) {
        const data = await res.json();
        setPiezas(data);
        const accionesIniciales: Record<number, { accion: string; observacion: string }> = {};
        data.forEach((p: InstalledPart) => {
          accionesIniciales[p.piezaId] = { accion: "ninguna", observacion: "" };
        });
        setMaintAcciones(accionesIniciales);
      }
    } catch (e) {
      console.error(e);
      showToast("Error al cargar componentes del equipo", "error");
    } finally {
      setCargandoPiezas(false);
    }
  };

  // Guardar mantenimiento
  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selEquipoId) {
      showToast("Por favor seleccione un equipo", "error");
      return;
    }

    const detalles = Object.entries(maintAcciones)
      .filter(([_, val]) => val.accion !== "ninguna")
      .map(([piezaId, val]) => ({
        piezaId: Number(piezaId),
        accion: val.accion,
        observacion: val.observacion
      }));

    if (detalles.length === 0) {
      showToast("Debe intervenir al menos un componente", "error");
      return;
    }

    setGuardando(true);
    try {
      const res = await fetch("/api/mantenimientos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipoId: Number(selEquipoId),
          usuarioId: Number(userId),
          tipo: maintTipo,
          fecha: maintFecha,
          observacionGeneral: maintObservacion,
          detalles
        })
      });

      if (res.ok) {
        showToast("Mantenimiento guardado correctamente");
        // Resetear formulario
        setSelUbicacionId("");
        setSelEquipoId("");
        setMaintObservacion("");
        setMaintTipo("preventivo");
        setMaintAcciones({});
        setPiezas([]);
        
        // Redireccionar al home móvil tras guardar después de un breve delay
        setTimeout(() => {
          router.push("/movil/homeMovil");
        }, 1500);
      } else {
        const err = await res.json();
        showToast(err.message || "Error al registrar el mantenimiento", "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Error de conexión", "error");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800 pb-8">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 left-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border transition-all duration-300 transform translate-y-0 ${
            toast.type === "success"
              ? "bg-emerald-900/90 text-emerald-100 border-emerald-700"
              : "bg-rose-900/90 text-rose-100 border-rose-700"
          }`}
        >
          <div className={`p-1.5 rounded-lg ${toast.type === "success" ? "bg-emerald-800 text-emerald-300" : "bg-rose-800 text-rose-300"}`}>
            <Sparkles size={16} />
          </div>
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* Header móvil */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between shadow-xs">
        <button
          onClick={() => router.push("/movil/homeMovil")}
          className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 text-sm font-bold cursor-pointer"
        >
          <ChevronLeft size={18} />
          <span>Atrás</span>
        </button>
        <span className="text-lg font-extrabold text-slate-900">Registrar Mantenimiento</span>
        <div className="w-10" /> {/* Spacer */}
      </header>

      {/* Contenido Principal */}
      <main className="flex-1 p-4 max-w-md mx-auto w-full space-y-4">
        <form onSubmit={handleGuardar} className="space-y-4">
          
          {/* Selección de Ubicación */}
          <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs space-y-2">
            <label className="block text-sm font-bold text-slate-450 uppercase mb-1">
              1. Seleccione Ubicación
            </label>
            {cargandoUbs ? (
              <div className="h-10 bg-slate-100 animate-pulse rounded-xl" />
            ) : (
              <select
                value={selUbicacionId}
                onChange={(e) => setSelUbicacionId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700 cursor-pointer h-10"
                required
              >
                <option value="">-- Seleccionar Ubicación --</option>
                {ubicaciones.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Selección de Equipo */}
          <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs space-y-2">
            <label className="block text-sm font-bold text-slate-450 uppercase mb-1">
              2. Seleccione Equipo
            </label>
            <select
              value={selEquipoId}
              onChange={(e) => setSelEquipoId(e.target.value)}
              disabled={!selUbicacionId}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700 cursor-pointer h-10 disabled:opacity-60 disabled:cursor-not-allowed"
              required
            >
              <option value="">
                {!selUbicacionId
                  ? "-- Primero seleccione ubicación --"
                  : "-- Seleccionar Equipo --"}
              </option>
              {equiposFiltrados.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.codigo} - {c.modelo.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Datos del Mantenimiento */}
          {selEquipoId && (
            <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs space-y-3">
              <label className="block text-sm font-bold text-slate-450 uppercase border-b border-slate-100 pb-1.5 mb-1">
                3. Datos Generales de la Ficha
              </label>

              <div>
                <label className="block text-xs font-bold text-slate-450 uppercase mb-1">Tipo</label>
                <select
                  value={maintTipo}
                  onChange={(e) => setMaintTipo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700 h-10"
                >
                  <option value="preventivo">Preventivo</option>
                  <option value="correctivo">Correctivo</option>
                  <option value="limpieza">Limpieza y Lubricación</option>
                  <option value="ajuste">Ajuste / Calibración</option>
                  <option value="revision">Revisión General</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-450 uppercase mb-1">Fecha</label>
                <input
                  type="date"
                  value={maintFecha}
                  onChange={(e) => setMaintFecha(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700 h-10 text-center"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-450 uppercase mb-1">Comentario General</label>
                <textarea
                  value={maintObservacion}
                  onChange={(e) => setMaintObservacion(e.target.value)}
                  rows={3}
                  placeholder="Detalles sobre el mantenimiento general..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700 resize-none"
                />
              </div>
            </div>
          )}

          {/* Componentes a Intervenir */}
          {selEquipoId && (
            <div className="space-y-3">
              <label className="block text-sm font-bold text-slate-450 uppercase tracking-wider px-1">
                4. Reporte por Componente
              </label>

              {cargandoPiezas ? (
                <div className="flex flex-col items-center justify-center p-8 bg-white border border-slate-100 rounded-xl">
                  <div className="w-6 h-6 border-3 border-brand-500 border-t-transparent rounded-full animate-spin mb-2" />
                  <span className="text-xs text-slate-400 font-bold">Cargando piezas...</span>
                </div>
              ) : piezas.length === 0 ? (
                <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-center space-y-2">
                  <AlertTriangle className="text-amber-600 mx-auto" size={24} />
                  <p className="text-sm font-bold text-amber-800">Este equipo no tiene piezas activas.</p>
                  <p className="text-xs text-amber-600">Por favor contacte al administrador para mapear las piezas en la versión web.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {piezas.map((p) => {
                    const seleccion = maintAcciones[p.piezaId] || { accion: "ninguna", observacion: "" };
                    
                    let progressColor = "bg-emerald-500";
                    let borderCard = "border-slate-200/90";
                    let accentBorder = "border-l-slate-400";
                    let stateText = "Correcto";

                    if (p.estadoSalud === "critico") {
                      progressColor = "bg-rose-500";
                      borderCard = "border-rose-200 bg-rose-50/5";
                      accentBorder = "border-l-rose-500";
                      stateText = "Urgente";
                    } else if (p.estadoSalud === "advertencia") {
                      progressColor = "bg-amber-500";
                      borderCard = "border-amber-200 bg-amber-50/5";
                      accentBorder = "border-l-amber-500";
                      stateText = "Desgaste alto";
                    }

                    if (seleccion.accion === "cambio") {
                      borderCard = "border-emerald-450 bg-emerald-50/10";
                      accentBorder = "border-l-emerald-600";
                    } else if (seleccion.accion === "ajuste") {
                      borderCard = "border-brand-500 bg-brand-50/10";
                      accentBorder = "border-l-brand-600";
                    }

                    return (
                      <div
                        key={p.id}
                        className={`bg-white p-4 rounded-xl border-t border-r border-b border-l-4 ${borderCard} ${accentBorder} shadow-sm space-y-3 transition-all`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {p.itemNumero && (
                                <span className="bg-slate-100 text-slate-700 font-bold px-1.5 py-0.5 rounded-sm text-xs">
                                  Item {p.itemNumero}
                                </span>
                              )}
                              <h4 className="text-sm font-bold text-slate-800 leading-tight">{p.nombre}</h4>
                            </div>
                            <span className="text-xs text-slate-400 font-medium block mt-0.5">
                              Cód: <span className="font-semibold text-slate-500">{p.codigoParte}</span>
                            </span>
                          </div>
                          
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                            p.estadoSalud === "critico"
                              ? "bg-rose-50 text-rose-700 border border-rose-100"
                              : p.estadoSalud === "advertencia"
                              ? "bg-amber-50 text-amber-700 border border-amber-100"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                          }`}>
                            {stateText}
                          </span>
                        </div>

                        {/* Barra de desgaste reducida */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-bold text-slate-500">
                            <span>Desgaste</span>
                            <span>{p.porcentajeUso}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full ${progressColor}`} style={{ width: `${p.porcentajeUso}%` }} />
                          </div>
                        </div>

                        {/* Detalles Temporales */}
                        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100/60 text-xs">
                          <div>
                            <span className="text-slate-450 block font-medium">Instalado</span>
                            <span className="text-slate-700 font-bold">
                              {new Date(p.fechaInstalacion).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="text-center">
                            <span className="text-slate-450 block font-medium">Uso</span>
                            <span className="text-slate-700 font-bold">
                              {p.diasTranscurridos} d
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-450 block font-medium">Quedan</span>
                            <span className={`font-black ${p.estadoSalud === "critico" ? "text-rose-600" : "text-slate-700"}`}>
                              {p.diasRestantes === 9999 ? "N/A" : `${p.diasRestantes} d`}
                            </span>
                          </div>
                        </div>

                        {/* Selector de acción móvil */}
                        <div className="pt-2 border-t border-dashed border-slate-100 space-y-2">
                          <label className="block text-xs font-bold text-slate-450 uppercase">Acción tomada:</label>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { label: "Ninguna", val: "ninguna" },
                              { label: "Cambiar", val: "cambio" },
                              { label: "Mantto.", val: "ajuste" }
                            ].map((opt) => (
                              <button
                                key={opt.val}
                                type="button"
                                onClick={() =>
                                  setMaintAcciones({
                                    ...maintAcciones,
                                    [p.piezaId]: { ...seleccion, accion: opt.val }
                                  })
                                }
                                className={`py-1.5 px-1 text-xs font-bold rounded-lg border transition-all cursor-pointer text-center ${
                                  seleccion.accion === opt.val
                                    ? opt.val === "cambio"
                                      ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                                      : opt.val === "ajuste"
                                      ? "bg-brand-600 border-brand-600 text-white shadow-sm"
                                      : "bg-slate-700 border-slate-700 text-white shadow-sm"
                                    : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>

                          {/* Campo de notas específicas si se intervino */}
                          {seleccion.accion !== "ninguna" && (
                            <input
                              type="text"
                              value={seleccion.observacion}
                              onChange={(e) =>
                                setMaintAcciones({
                                  ...maintAcciones,
                                  [p.piezaId]: { ...seleccion, observacion: e.target.value }
                                })
                              }
                              placeholder="Nota sobre esta pieza..."
                              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700 mt-1"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Botón de Guardar Mantenimiento */}
          {selEquipoId && piezas.length > 0 && (
            <div className="pt-2">
              <button
                type="submit"
                disabled={guardando}
                className={`w-full py-3 px-4 rounded-xl text-base font-bold text-white shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  guardando ? "bg-slate-300 cursor-not-allowed" : "bg-brand-600 hover:bg-brand-700 shadow-brand-100"
                }`}
              >
                {guardando ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Wrench size={16} />
                    <span>Guardar Mantenimiento</span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
