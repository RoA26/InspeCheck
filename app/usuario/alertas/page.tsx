"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  Plus,
  Trash2,
  AlertTriangle,
  RefreshCw,
  Search,
  CheckCircle,
  HelpCircle,
  ArrowLeft,
  Settings,
  Laptop
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";

type AlertaConfig = {
  id: number;
  equipoId: number;
  itemId: number;
  valorFalla: string;
  critico: boolean;
  activo: boolean;
  equipo: {
    codigo: string;
    modelo: { nombre: string };
    ubicacion: { nombre: string };
  };
  item: {
    nombre: string;
    tipo: string;
  };
};

type EquipoOption = {
  id: number;
  codigo: string;
  ubicacionId: number;
  ubicacion: { nombre: string };
};

type ItemOption = {
  id: number;
  nombre: string;
  tipo: string;
};

type UbicacionOption = {
  id: number;
  nombre: string;
};

export default function AlertasConfigPage() {
  const router = useRouter();
  const { role, user } = useAuthStore();
  const esAdmin = role === "admin";

  const [configs, setConfigs] = useState<AlertaConfig[]>([]);
  const [equipos, setEquipos] = useState<EquipoOption[]>([]);
  const [items, setItems] = useState<ItemOption[]>([]);
  const [ubicaciones, setUbicaciones] = useState<UbicacionOption[]>([]);

  // Estados de Filtros y Formularios
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [filtroTexto, setFiltroTexto] = useState("");

  // Formulario de Nueva Regla
  const [mostrarForm, setMostrarForm] = useState(false);
  const [formEquipoId, setFormEquipoId] = useState("");
  const [formItemId, setFormItemId] = useState("");
  const [formValorFalla, setFormValorFalla] = useState("NO");
  const [formCritico, setFormCritico] = useState(false);

  const cargarDatos = async () => {
    setCargando(true);
    setMensaje("");
    try {
      const [resConf, resCan, resIt, resUb] = await Promise.all([
        fetch("/api/alertas-config"),
        fetch("/api/equipos"),
        fetch("/api/checklist-items"),
        fetch("/api/ubicaciones"),
      ]);

      if (!resConf.ok || !resCan.ok || !resIt.ok || !resUb.ok) {
        throw new Error("Error al descargar los datos del servidor");
      }

      setConfigs(await resConf.json());
      setEquipos(await resCan.json());
      setItems(await resIt.json());
      setUbicaciones(await resUb.json());
    } catch (err: any) {
      setMensaje(err.message || "Error al cargar la información.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (!esAdmin && role !== null) {
      router.push("/dashboard");
      return;
    }
    void cargarDatos();
  }, [role]);

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formEquipoId || !formItemId || !formValorFalla) {
      alert("Por favor completa todos los campos del formulario");
      return;
    }

    setGuardando(true);
    setMensaje("");
    try {
      const res = await fetch("/api/alertas-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipoId: Number(formEquipoId),
          itemId: Number(formItemId),
          valorFalla: formValorFalla,
          critico: formCritico,
          activo: true,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || "Error al guardar la regla");
      }

      // Reiniciar formulario y refrescar lista
      setFormEquipoId("");
      setFormItemId("");
      setFormValorFalla("NO");
      setFormCritico(false);
      setMostrarForm(false);
      await cargarDatos();
      setMensaje("Regla de alerta guardada con éxito");
    } catch (err: any) {
      setMensaje("Error: " + err.message);
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id: number) => {
    if (!confirm("¿Estás seguro de eliminar esta regla personalizada? El equipo volverá al comportamiento de falla por defecto.")) {
      return;
    }

    try {
      const res = await fetch(`/api/alertas-config?id=${id}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Error al eliminar la regla");

      await cargarDatos();
      setMensaje("Regla eliminada. Comportamiento por defecto restablecido.");
    } catch (err: any) {
      setMensaje("Error al eliminar: " + err.message);
    }
  };

  const configsFiltradas = configs.filter((c) =>
    c.equipo.codigo.toLowerCase().includes(filtroTexto.toLowerCase()) ||
    c.equipo.ubicacion.nombre.toLowerCase().includes(filtroTexto.toLowerCase()) ||
    c.item.nombre.toLowerCase().includes(filtroTexto.toLowerCase()) ||
    c.valorFalla.toLowerCase().includes(filtroTexto.toLowerCase())
  );

  if (!esAdmin) return null;

  return (
    <div className="space-y-6 pb-12">
      {/* Botón Volver y Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => router.push("/usuario")}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-brand-600 transition-colors cursor-pointer mb-2"
          >
            <ArrowLeft size={14} />
            <span>Volver a Configuración</span>
          </button>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2">
            <BellRing className="text-brand-600" size={24} />
            <span>Configuración de Alertas por Equipo</span>
          </h1>
          <p className="text-slate-500 text-xs mt-0.5">
            Personaliza qué respuestas marcan fallas críticas o normales por equipo individual.
          </p>
        </div>

        <button
          onClick={() => setMostrarForm(!mostrarForm)}
          className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-all shrink-0"
        >
          <Plus size={16} />
          <span>{mostrarForm ? "Ocultar Formulario" : "Nueva Regla de Alerta"}</span>
        </button>
      </div>

      {/* Banner de Mensajes */}
      {mensaje && (
        <div className={`p-4 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
          mensaje.startsWith("Error")
            ? "bg-red-50 text-red-700 border-red-100"
            : "bg-green-50 text-green-700 border-green-100"
        }`}>
          {mensaje.startsWith("Error") ? <AlertTriangle size={14} /> : <CheckCircle size={14} />}
          <span>{mensaje}</span>
        </div>
      )}

      {/* Formulario de Nueva Regla */}
      {mostrarForm && (
        <form onSubmit={handleGuardar} className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm space-y-4 max-w-2xl animate-in fade-in zoom-in duration-200">
          <h3 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-1.5 border-b border-slate-50 pb-2">
            <Settings size={16} className="text-brand-500" />
            <span>Agregar Regla Personalizada</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Selección de Equipo */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                Seleccionar Equipo
              </label>
              <select
                value={formEquipoId}
                onChange={(e) => setFormEquipoId(e.target.value)}
                required
                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs font-semibold focus:bg-white focus:ring-1 focus:ring-brand-500 focus:outline-hidden transition-all"
              >
                <option value="">-- Elige un equipo --</option>
                {equipos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.codigo} &bull; {c.ubicacion.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Selección de Ítem */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                Ítem del Checklist
              </label>
              <select
                value={formItemId}
                onChange={(e) => setFormItemId(e.target.value)}
                required
                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs font-semibold focus:bg-white focus:ring-1 focus:ring-brand-500 focus:outline-hidden transition-all"
              >
                <option value="">-- Elige un ítem --</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nombre} ({i.tipo === "boolean" ? "Sí/No" : "Texto"})
                  </option>
                ))}
              </select>
            </div>

            {/* Valor de Falla */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                Respuesta que detona una Falla
              </label>
              <select
                value={formValorFalla}
                onChange={(e) => setFormValorFalla(e.target.value)}
                required
                className="w-full bg-slate-50 border border-slate-100 rounded-xl px-3 py-2 text-xs font-semibold focus:bg-white focus:ring-1 focus:ring-brand-500 focus:outline-hidden transition-all"
              >
                <option value="SI">SI</option>
                <option value="NO">NO</option>
                <option value="MALO">MALO</option>
                <option value="DEFECTUOSO">DEFECTUOSO</option>
                <option value="X">X (Equis)</option>
                <option value="ignorar">IGNORAR (Nunca generar alertas para este ítem)</option>
              </select>
              <p className="text-[10px] text-slate-400 mt-1">
                Si eliges "IGNORAR", el sistema omitirá cualquier reporte de falla para este componente en este equipo.
              </p>
            </div>

            {/* Criticidad */}
            <div className="flex items-center h-full pt-6">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formCritico}
                  onChange={(e) => setFormCritico(e.target.checked)}
                  className="w-4 h-4 text-brand-600 bg-slate-100 border-slate-350 rounded-sm focus:ring-brand-500 focus:outline-hidden cursor-pointer"
                />
                <div>
                  <span className="text-xs font-bold text-slate-700 block">¿Es una Alerta Crítica?</span>
                  <span className="text-[10px] text-slate-400 block">Reportará en rojo intenso en el dashboard.</span>
                </div>
              </label>
            </div>

          </div>

          <div className="flex justify-end gap-2 border-t border-slate-50 pt-4">
            <button
              type="button"
              onClick={() => setMostrarForm(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer disabled:bg-slate-300"
            >
              {guardando ? "Guardando..." : "Guardar Regla"}
            </button>
          </div>
        </form>
      )}

      {/* Listado y Filtros */}
      <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-50 pb-4">
          <div>
            <h3 className="text-sm font-black text-slate-800 tracking-tight">Reglas de Alerta Activas</h3>
            <p className="text-[11px] text-slate-400">Listado de reglas de diagnóstico personalizadas.</p>
          </div>

          {/* Buscador */}
          <div className="relative w-full sm:w-64">
            <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-slate-400">
              <Search size={14} />
            </span>
            <input
              type="text"
              value={filtroTexto}
              onChange={(e) => setFiltroTexto(e.target.value)}
              placeholder="Buscar regla..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-xs font-medium focus:bg-white focus:ring-1 focus:ring-brand-500 focus:outline-hidden transition-all placeholder:text-slate-400"
            />
          </div>
        </div>

        {cargando ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <RefreshCw size={24} className="animate-spin text-brand-500 mb-2" />
            <p className="text-xs font-medium">Cargando reglas...</p>
          </div>
        ) : configsFiltradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <BellRing size={32} className="text-slate-300 mb-2" />
            <p className="text-xs font-semibold">No se encontraron reglas de alertas personalizadas.</p>
            <p className="text-[10px] text-slate-400">El sistema evaluará todas las inspecciones con la lógica estándar.</p>
          </div>
        ) : (
          <>
          {/* Teléfono: tarjetas (la tabla queda desde 768 px) */}
          <ul className="md:hidden divide-y divide-slate-100">
            {configsFiltradas.map((c) => (
              <li key={c.id} className="flex items-start gap-2 py-3">
                <div className="min-w-0 flex-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-800">{c.equipo.codigo}</span>
                    <span className="truncate text-[11px] font-semibold text-slate-400">{c.equipo.modelo.nombre}</span>
                  </div>
                  <p className="text-slate-500">{c.equipo.ubicacion.nombre}</p>
                  <p className="mt-1 font-semibold text-slate-700">{c.item.nombre}</p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-sm font-bold text-[10px] ${
                        c.valorFalla === "ignorar" ? "bg-slate-100 text-slate-600" : "bg-rose-50 text-rose-700 border border-rose-100"
                      }`}
                    >
                      {c.valorFalla.toUpperCase()}
                    </span>
                    {c.critico ? (
                      <span className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-150 rounded-lg font-bold text-[10px] uppercase">
                        Crítico
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-slate-50 text-slate-500 border border-slate-150 rounded-lg font-semibold text-[10px]">
                        Normal
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => void handleEliminar(c.id)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 active:bg-red-50 active:text-red-600"
                  aria-label="Eliminar regla personalizada"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                  <th className="pb-3 pl-2">Equipo / Modelo</th>
                  <th className="pb-3">Ubicación</th>
                  <th className="pb-3">Ítem Evaluado</th>
                  <th className="pb-3 text-center">Valor Falla</th>
                  <th className="pb-3 text-center">Criticidad</th>
                  <th className="pb-3 text-right pr-2">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {configsFiltradas.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/40 transition-colors text-xs">
                    
                    {/* Equipo */}
                    <td className="py-3.5 pl-2 font-bold text-slate-800">
                      <div>
                        <span>{c.equipo.codigo}</span>
                        <span className="text-[9px] font-semibold text-slate-400 block mt-0.5">
                          {c.equipo.modelo.nombre}
                        </span>
                      </div>
                    </td>

                    {/* Ubicación */}
                    <td className="py-3.5 font-medium text-slate-600">
                      {c.equipo.ubicacion.nombre}
                    </td>

                    {/* Ítem */}
                    <td className="py-3.5 font-medium text-slate-700 font-semibold">
                      {c.item.nombre}
                    </td>

                    {/* Valor de Falla */}
                    <td className="py-3.5 text-center">
                      <span className={`px-2 py-0.5 rounded-sm font-bold text-[10px] ${
                        c.valorFalla === "ignorar" 
                          ? "bg-slate-100 text-slate-600" 
                          : "bg-rose-50 text-rose-700 border border-rose-100"
                      }`}>
                        {c.valorFalla.toUpperCase()}
                      </span>
                    </td>

                    {/* Criticidad */}
                    <td className="py-3.5 text-center">
                      {c.critico ? (
                        <span className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-150 rounded-lg font-bold text-[9px] uppercase">
                          Crítico
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-slate-50 text-slate-500 border border-slate-150 rounded-lg font-semibold text-[9px]">
                          Normal
                        </span>
                      )}
                    </td>

                    {/* Acciones */}
                    <td className="py-3.5 text-right pr-2">
                      <button
                        onClick={() => void handleEliminar(c.id)}
                        className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-all inline-flex items-center gap-1 cursor-pointer"
                        title="Eliminar regla personalizada"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

    </div>
  );
}
