"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Wrench,
  History,
  BookOpen,
  CheckSquare,
  Plus,
  Trash2,
  Calendar,
  AlertTriangle,
  FileText,
  User,
  Clock,
  Sparkles,
  Info,
  Layers,
  Settings,
  ShieldAlert,
  ListFilter,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import MapeoModal from "@/app/components/mantenimiento/mapeoModal";

import TablaDesplazable from "@/app/components/TablaDesplazable";
type ModelOption = {
  id: number;
  nombre: string;
};

type UbicacionOption = {
  id: number;
  nombre: string;
};

type EquipoOption = {
  id: number;
  codigo: string;
  modeloId: number;
  ubicacionId: number;
  modelo: { nombre: string };
  ubicacion: { nombre: string };
};

// Componente de Selección Buscable Premium
interface SearchableSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: EquipoOption[];
  placeholder: string;
}

const SearchableSelect = ({ value, onChange, options, placeholder }: SearchableSelectProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selectedOption = options.find((o) => o.id.toString() === value);

  const filteredOptions = options.filter(
    (o) =>
      o.codigo.toLowerCase().includes(search.toLowerCase()) ||
      o.modelo.nombre.toLowerCase().includes(search.toLowerCase()) ||
      o.ubicacion.nombre.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between text-sm font-semibold px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100/50 focus:outline-none transition-all text-left cursor-pointer"
      >
        <span className={selectedOption ? "text-slate-800" : "text-slate-400"}>
          {selectedOption
            ? `${selectedOption.codigo} - ${selectedOption.modelo.nombre} (${selectedOption.ubicacion.nombre})`
            : placeholder}
        </span>
        <ChevronDown size={14} className="text-slate-400 shrink-0 ml-1" />
      </button>

      {isOpen && (
        <>
          {/* Capa de fondo para cerrar al hacer clic afuera */}
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          
          <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in duration-200 max-w-full">
            {/* Buscador interno */}
            <div className="p-2 border-b border-slate-100 flex items-center gap-1.5 bg-slate-50/50">
              <Search size={12} className="text-slate-400 shrink-0 ml-1" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar equipo..."
                className="w-full bg-transparent text-xs font-bold border-none outline-none focus:ring-0 text-slate-800"
                autoFocus
              />
            </div>
            
            {/* Lista de opciones */}
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-50">
              {filteredOptions.length === 0 ? (
                <div className="p-3 text-xs text-slate-400 text-center font-bold">
                  No se encontraron resultados
                </div>
              ) : (
                filteredOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id.toString());
                      setIsOpen(false);
                      setSearch("");
                    }}
                    className={`w-full text-left px-3 py-2 hover:bg-slate-50 flex flex-col gap-0.5 transition-colors cursor-pointer ${
                      opt.id.toString() === value ? "bg-brand-50/40" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-slate-800">{opt.codigo}</span>
                      <span className="text-[11px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded uppercase">
                        {opt.modelo.nombre}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 font-medium">{opt.ubicacion.nombre}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// Componente de Selección Genérica Premium
interface GenericSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: { id: string | number; nombre: string }[];
  placeholder: string;
  searchPlaceholder?: string;
  showSearch?: boolean;
}

const GenericSelect = ({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder = "Buscar...",
  showSearch = true,
}: GenericSelectProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selectedOption = options.find((o) => o.id.toString() === value);

  const filteredOptions = options.filter((o) =>
    o.nombre.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between text-sm font-semibold px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 hover:bg-slate-100/50 focus:outline-none transition-all text-left cursor-pointer h-[38px]"
      >
        <span className={selectedOption ? "text-slate-800" : "text-slate-400"}>
          {selectedOption ? selectedOption.nombre : placeholder}
        </span>
        <ChevronDown size={14} className="text-slate-400 shrink-0 ml-1" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in duration-200 max-w-full">
            {showSearch && (
              <div className="p-2 border-b border-slate-100 flex items-center gap-1.5 bg-slate-50/50">
                <Search size={12} className="text-slate-400 shrink-0 ml-1" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs font-bold border-none outline-none focus:ring-0 text-slate-800"
                  autoFocus
                />
              </div>
            )}
            
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-50">
              {filteredOptions.length === 0 ? (
                <div className="p-3 text-xs text-slate-400 text-center font-bold">
                  No se encontraron resultados
                </div>
              ) : (
                filteredOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id.toString());
                      setIsOpen(false);
                      setSearch("");
                    }}
                    className={`w-full text-left px-3 py-2.5 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors cursor-pointer ${
                      opt.id.toString() === value ? "bg-brand-50/40 text-brand-600 font-bold" : ""
                    }`}
                  >
                    {opt.nombre}
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

type PartCatalog = {
  id: number;
  modeloId: number;
  nombre: string;
  codigoParte: string;
  itemNumero: number | null;
  duracionDias: number | null;
  modelo: { nombre: string };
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

type MaintenanceHistory = {
  id: number;
  equipoId: number;
  usuarioId: number;
  fecha: string;
  tipo: string;
  observacionGeneral: string | null;
  equipo: {
    codigo: string;
    modeloId: number;
    ubicacionId: number;
    modelo: { nombre: string };
    ubicacion: { nombre: string };
  };
  usuario: {
    user: string;
  };
  detalles: {
    id: number;
    piezaId: number;
    accion: string;
    observacion: string | null;
    pieza: {
      nombre: string;
      codigoParte: string;
    };
  }[];
};

export default function MantenimientoPage() {
  const user = useAuthStore((state) => state.user);
  const userId = useAuthStore((state) => state.id) || 1; // Fallback a 1 si no está cargado
  const role = useAuthStore((state) => state.role);
  const esAdmin = role === "admin";

  // Navegación de pestañas
  const [activeTab, setActiveTab] = useState<"registrar" | "historial" | "catalogo" | "estado" | "despiece">("registrar");

  // Opciones generales
  const [modelos, setModelos] = useState<ModelOption[]>([]);
  const [equipos, setEquipos] = useState<EquipoOption[]>([]);
  
  // Estado para pestaña: Registrar Mantenimiento
  const [regUbicacionId, setRegUbicacionId] = useState<string>("");
  const [regEquipoId, setRegEquipoId] = useState<string>("");
  const [regTipo, setRegTipo] = useState<string>("preventivo");
  const [regFecha, setRegFecha] = useState<string>(new Date().toISOString().split("T")[0]);
  const [regObservacion, setRegObservacion] = useState<string>("");
  const [regPiezasInstaladas, setRegPiezasInstaladas] = useState<InstalledPart[]>([]);
  const [regAcciones, setRegAcciones] = useState<Record<number, { accion: string; observacion: string }>>({});
  const [cargandoRegPiezas, setCargandoRegPiezas] = useState<boolean>(false);
  const [guardandoMantenimiento, setGuardandoMantenimiento] = useState<boolean>(false);

  // Estado para pestaña: Historial
  const [historial, setHistorial] = useState<MaintenanceHistory[]>([]);
  const [filtroHistorialEquipoId, setFiltroHistorialEquipoId] = useState<string>("");
  const [filtroHistorialModeloId, setFiltroHistorialModeloId] = useState<string>("");
  const [filtroHistorialUbicacionId, setFiltroHistorialUbicacionId] = useState<string>("");
  const [filtroHistorialFechaInicio, setFiltroHistorialFechaInicio] = useState<string>("");
  const [filtroHistorialFechaFin, setFiltroHistorialFechaFin] = useState<string>("");
  const [ubicaciones, setUbicaciones] = useState<UbicacionOption[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState<boolean>(false);
  const [expandedMaintId, setExpandedMaintId] = useState<number | null>(null);
  const [mostrarFiltrosHistorial, setMostrarFiltrosHistorial] = useState<boolean>(false);

  // Estado para pestaña: Catálogo de piezas
  const [catalogoPiezas, setCatalogoPiezas] = useState<PartCatalog[]>([]);
  const [filtroModeloId, setFiltroModeloId] = useState<string>("");
  const [cargandoCatalogo, setCargandoCatalogo] = useState<boolean>(false);
  
  // Formulario pieza catálogo
  const [nuevaPiezaNombre, setNuevaPiezaNombre] = useState("");
  const [nuevaPiezaCodigo, setNuevaPiezaCodigo] = useState("");
  const [nuevaPiezaItem, setNuevaPiezaItem] = useState("");
  const [nuevaPiezaDuracion, setNuevaPiezaDuracion] = useState("");
  const [nuevaPiezaModeloId, setNuevaPiezaModeloId] = useState("");
  const [editPiezaId, setEditPiezaId] = useState<number | null>(null);
  const [guardandoPieza, setGuardandoPieza] = useState(false);

  // Estado para pestaña: Estado de salud de piezas por equipo
  const [estadoUbicacionId, setEstadoUbicacionId] = useState<string>("");
  const [estadoEquipoId, setEstadoEquipoId] = useState<string>("");
  const [estadoPiezas, setEstadoPiezas] = useState<InstalledPart[]>([]);
  const [cargandoEstadoPiezas, setCargandoEstadoPiezas] = useState<boolean>(false);

  // Modal de Mapeo Checklist-Piezas
  const [mostrarModalMapeo, setMostrarModalMapeo] = useState<boolean>(false);

  // Equipos filtrados por ubicación para Registrar Mantenimiento
  const equiposFiltradosRegistro = useMemo(() => {
    if (!regUbicacionId) return [];
    return equipos.filter((c) => c.ubicacionId === Number(regUbicacionId));
  }, [equipos, regUbicacionId]);

  // Equipos filtrados por ubicación para Salud de Equipos
  const equiposFiltradosEstado = useMemo(() => {
    if (!estadoUbicacionId) return [];
    return equipos.filter((c) => c.ubicacionId === Number(estadoUbicacionId));
  }, [equipos, estadoUbicacionId]);

  // Resetear equipo seleccionado cuando cambia la ubicación
  useEffect(() => {
    setRegEquipoId("");
  }, [regUbicacionId]);

  useEffect(() => {
    setEstadoEquipoId("");
  }, [estadoUbicacionId]);

  // Notificaciones flotantes
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Cargar datos al montar
  useEffect(() => {
    cargarModelos();
    cargarEquipos();
    cargarUbicaciones();
  }, []);

  // Cargar modelos
  const cargarModelos = async () => {
    try {
      const res = await fetch("/api/modelos");
      if (res.ok) {
        const data: { id: number; nombre: string; tipoEquipo: { nombre: string } }[] = await res.json();
        // Dos tipos pueden tener modelos con el mismo nombre: se muestra "Tipo · Modelo"
        setModelos(data.map((m) => ({ id: m.id, nombre: `${m.tipoEquipo.nombre} · ${m.nombre}` })));
        if (data.length > 0) setNuevaPiezaModeloId(data[0].id.toString());
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Cargar equipos
  const cargarEquipos = async () => {
    try {
      const res = await fetch("/api/equipos");
      if (res.ok) {
        const data = await res.json();
        setEquipos(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Cargar ubicaciones
  const cargarUbicaciones = async () => {
    try {
      const res = await fetch("/api/ubicaciones");
      if (res.ok) {
        const data = await res.json();
        setUbicaciones(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Cargar piezas instaladas al seleccionar un equipo para REGISTRAR
  useEffect(() => {
    if (regEquipoId) {
      cargarPiezasParaRegistro(Number(regEquipoId));
    } else {
      setRegPiezasInstaladas([]);
      setRegAcciones({});
    }
  }, [regEquipoId]);

  const cargarPiezasParaRegistro = async (equipoId: number) => {
    setCargandoRegPiezas(true);
    try {
      const res = await fetch(`/api/equipos/${equipoId}/piezas`);
      if (res.ok) {
        const data = await res.json();
        setRegPiezasInstaladas(data);
        // Inicializar acciones vacías
        const accionesIniciales: Record<number, { accion: string; observacion: string }> = {};
        data.forEach((p: InstalledPart) => {
          accionesIniciales[p.piezaId] = { accion: "ninguna", observacion: "" };
        });
        setRegAcciones(accionesIniciales);
      }
    } catch (e) {
      console.error(e);
      showToast("Error al cargar piezas del equipo", "error");
    } finally {
      setCargandoRegPiezas(false);
    }
  };

  const irAlEquipoAnterior = () => {
    if (equipos.length === 0) return;
    const currentIndex = equipos.findIndex((c) => c.id.toString() === regEquipoId);
    let newIndex = equipos.length - 1;
    if (currentIndex > 0) {
      newIndex = currentIndex - 1;
    }
    setRegEquipoId(equipos[newIndex].id.toString());
  };

  const irAlSiguienteEquipo = () => {
    if (equipos.length === 0) return;
    const currentIndex = equipos.findIndex((c) => c.id.toString() === regEquipoId);
    let newIndex = 0;
    if (currentIndex !== -1 && currentIndex < equipos.length - 1) {
      newIndex = currentIndex + 1;
    }
    setRegEquipoId(equipos[newIndex].id.toString());
  };

  // Sincronizar catálogo para equipo
  const inicializarPiezasEquipo = async (equipoId: number, tipo: "registro" | "estado") => {
    try {
      const res = await fetch(`/api/equipos/${equipoId}/piezas`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || "Piezas sincronizadas correctamente");
        if (tipo === "registro") {
          cargarPiezasParaRegistro(equipoId);
        } else {
          cargarPiezasParaEstado(equipoId);
        }
      } else {
        showToast(data.message || "No se pudieron sincronizar las piezas.", "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Error de red al inicializar piezas", "error");
    }
  };

  // Cargar piezas instaladas al seleccionar un equipo para VER ESTADO
  useEffect(() => {
    if (estadoEquipoId) {
      cargarPiezasParaEstado(Number(estadoEquipoId));
    } else {
      setEstadoPiezas([]);
    }
  }, [estadoEquipoId]);

  const cargarPiezasParaEstado = async (equipoId: number) => {
    setCargandoEstadoPiezas(true);
    try {
      const res = await fetch(`/api/equipos/${equipoId}/piezas`);
      if (res.ok) {
        const data = await res.json();
        setEstadoPiezas(data);
      }
    } catch (e) {
      console.error(e);
      showToast("Error al cargar estado de las piezas", "error");
    } finally {
      setCargandoEstadoPiezas(false);
    }
  };

  // Cargar catálogo de piezas
  useEffect(() => {
    if (activeTab === "catalogo") {
      cargarCatalogo();
    }
  }, [activeTab, filtroModeloId]);

  const cargarCatalogo = async () => {
    setCargandoCatalogo(true);
    try {
      let url = "/api/piezas";
      if (filtroModeloId) {
        url += `?modeloId=${filtroModeloId}`;
      }
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setCatalogoPiezas(data);
      }
    } catch (e) {
      console.error(e);
      showToast("Error al cargar catálogo", "error");
    } finally {
      setCargandoCatalogo(false);
    }
  };

  // Cargar Historial
  useEffect(() => {
    if (activeTab === "historial") {
      cargarHistorial();
    }
  }, [activeTab]);

  const cargarHistorial = async () => {
    setCargandoHistorial(true);
    try {
      let url = "/api/mantenimientos";
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setHistorial(data);
      }
    } catch (e) {
      console.error(e);
      showToast("Error al cargar historial", "error");
    } finally {
      setCargandoHistorial(false);
    }
  };

  // Filtrar y ordenar el historial en el cliente
  const historialFiltrado = useMemo(() => {
    return historial
      .filter((m) => {
        if (filtroHistorialEquipoId && m.equipoId !== Number(filtroHistorialEquipoId)) {
          return false;
        }
        if (filtroHistorialModeloId && m.equipo.modeloId !== Number(filtroHistorialModeloId)) {
          return false;
        }
        if (filtroHistorialUbicacionId && m.equipo.ubicacionId !== Number(filtroHistorialUbicacionId)) {
          return false;
        }
        if (filtroHistorialFechaInicio) {
          const mFecha = new Date(m.fecha).toISOString().split("T")[0];
          if (mFecha < filtroHistorialFechaInicio) return false;
        }
        if (filtroHistorialFechaFin) {
          const mFecha = new Date(m.fecha).toISOString().split("T")[0];
          if (mFecha > filtroHistorialFechaFin) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [
    historial,
    filtroHistorialEquipoId,
    filtroHistorialModeloId,
    filtroHistorialUbicacionId,
    filtroHistorialFechaInicio,
    filtroHistorialFechaFin,
  ]);

  const limpiarFiltrosHistorial = () => {
    setFiltroHistorialEquipoId("");
    setFiltroHistorialModeloId("");
    setFiltroHistorialUbicacionId("");
    setFiltroHistorialFechaInicio("");
    setFiltroHistorialFechaFin("");
  };

  // Registrar mantenimiento (submit)
  const handleGuardarMantenimiento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regEquipoId) {
      showToast("Debe seleccionar un equipo", "error");
      return;
    }

    // Filtrar sólo detalles con acciones diferentes a 'ninguna'
    const detalles = Object.entries(regAcciones)
      .filter(([_, value]) => value.accion !== "ninguna")
      .map(([piezaId, value]) => ({
        piezaId: Number(piezaId),
        accion: value.accion,
        observacion: value.observacion,
      }));

    if (detalles.length === 0) {
      showToast("Debe reportar al menos una intervención o cambio en alguna pieza", "error");
      return;
    }

    setGuardandoMantenimiento(true);
    try {
      const res = await fetch("/api/mantenimientos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipoId: Number(regEquipoId),
          usuarioId: Number(userId),
          tipo: regTipo,
          fecha: regFecha,
          observacionGeneral: regObservacion,
          detalles,
        }),
      });

      if (res.ok) {
        showToast("Mantenimiento registrado y guardado con éxito");
        // Resetear form
        setRegEquipoId("");
        setRegObservacion("");
        setRegTipo("preventivo");
        setRegAcciones({});
        setRegPiezasInstaladas([]);
      } else {
        const errData = await res.json();
        showToast(errData.message || "Error al guardar el mantenimiento", "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Error de red al guardar mantenimiento", "error");
    } finally {
      setGuardandoMantenimiento(false);
    }
  };

  // Crear/Editar pieza catálogo
  const handleGuardarPieza = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevaPiezaNombre || !nuevaPiezaCodigo || !nuevaPiezaModeloId) {
      showToast("Nombre, código y modelo son obligatorios", "error");
      return;
    }

    setGuardandoPieza(true);
    try {
      const payload = {
        id: editPiezaId || undefined,
        modeloId: Number(nuevaPiezaModeloId),
        nombre: nuevaPiezaNombre,
        codigoParte: nuevaPiezaCodigo,
        itemNumero: nuevaPiezaItem ? Number(nuevaPiezaItem) : null,
        duracionDias: nuevaPiezaDuracion ? Number(nuevaPiezaDuracion) : null,
      };

      const res = await fetch("/api/piezas", {
        method: editPiezaId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        showToast(editPiezaId ? "Pieza actualizada correctamente" : "Pieza añadida al catálogo");
        // Limpiar form
        setNuevaPiezaNombre("");
        setNuevaPiezaCodigo("");
        setNuevaPiezaItem("");
        setNuevaPiezaDuracion("");
        setEditPiezaId(null);
        cargarCatalogo();
      } else {
        const errData = await res.json();
        showToast(errData.message || "Error al guardar pieza", "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Error de red al guardar pieza", "error");
    } finally {
      setGuardandoPieza(false);
    }
  };

  // Cargar pieza para edición
  const iniciarEditarPieza = (pieza: PartCatalog) => {
    setEditPiezaId(pieza.id);
    setNuevaPiezaNombre(pieza.nombre);
    setNuevaPiezaCodigo(pieza.codigoParte);
    setNuevaPiezaItem(pieza.itemNumero?.toString() || "");
    setNuevaPiezaDuracion(pieza.duracionDias?.toString() || "");
    setNuevaPiezaModeloId(pieza.modeloId.toString());
  };

  // Desactivar/Eliminar pieza catálogo
  const eliminarPieza = async (id: number) => {
    if (!confirm("¿Está seguro que desea eliminar esta pieza del catálogo? Esto no afectará los mantenimientos históricos.")) return;
    try {
      const res = await fetch(`/api/piezas?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        showToast("Pieza eliminada del catálogo");
        cargarCatalogo();
      } else {
        showToast("No se pudo eliminar la pieza", "error");
      }
    } catch (e) {
      console.error(e);
      showToast("Error al eliminar la pieza", "error");
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[9999] flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border transition-all duration-300 transform translate-y-0 ${
            toast.type === "success"
              ? "bg-emerald-900/90 text-emerald-100 border-emerald-700"
              : "bg-rose-900/90 text-rose-100 border-rose-700"
          }`}
        >
          <div className={`p-1.5 rounded-lg ${toast.type === "success" ? "bg-emerald-800 text-emerald-355" : "bg-rose-800 text-rose-300"}`}>
            <Sparkles size={16} />
          </div>
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-brand-50 text-brand-600 border border-brand-100 text-xs font-extrabold uppercase px-2 py-0.5 rounded-md tracking-wider">
              Mantenimiento y Piezas
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-800 mt-1 tracking-tight">
            Gestión de Mantenimiento
          </h1>
          <p className="text-slate-500 text-xs mt-0.5">
            Registro de intervenciones, control de vida útil por pieza y catálogo maestro.
          </p>
        </div>
      </div>

      {/* Botonera de Pestañas */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveTab("registrar")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === "registrar"
              ? "bg-brand-600 text-white shadow-md shadow-brand-100"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Wrench size={14} />
          <span>Registrar Mantenimiento</span>
        </button>
        <button
          onClick={() => setActiveTab("estado")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === "estado"
              ? "bg-brand-600 text-white shadow-md shadow-brand-100"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <ShieldAlert size={14} />
          <span>Salud de Equipos (Piezas)</span>
        </button>
        <button
          onClick={() => setActiveTab("historial")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === "historial"
              ? "bg-brand-600 text-white shadow-md shadow-brand-100"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <History size={14} />
          <span>Historial General</span>
        </button>
        <button
          onClick={() => setActiveTab("catalogo")}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === "catalogo"
              ? "bg-brand-600 text-white shadow-md shadow-brand-100"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <BookOpen size={14} />
          <span>Catálogo de Piezas</span>
        </button>
        <Link
          href="/equipos/despiece?from=mantenimiento"
          className="flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-xl transition-all cursor-pointer bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-brand-600 hover:border-brand-200"
        >
          <Crosshair size={14} />
          <span>Diagrama & Despiece</span>
        </Link>
      </div>

      {/* Contenido Dinámico según pestaña */}
      <div className="mt-4">
        {/* PESTAÑA: REGISTRAR MANTENIMIENTO */}
        {activeTab === "registrar" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Formulario Izquierda (Header) */}
            <div className="lg:col-span-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
              <h3 className="text-base font-black text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2">
                <Info size={16} className="text-brand-500" />
                <span>Datos Generales</span>
              </h3>
              
              <form onSubmit={handleGuardarMantenimiento} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Filtrar por Ubicación
                  </label>
                  <div className="relative mb-3">
                    <GenericSelect
                      value={regUbicacionId}
                      onChange={setRegUbicacionId}
                      options={ubicaciones}
                      placeholder="-- Seleccionar Ubicación --"
                      searchPlaceholder="Buscar ubicación..."
                    />
                  </div>

                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Seleccionar Equipo
                  </label>
                  <SearchableSelect
                    value={regEquipoId}
                    onChange={setRegEquipoId}
                    options={equiposFiltradosRegistro}
                    placeholder={regUbicacionId ? "-- Seleccionar Equipo --" : "-- Seleccione Ubicación Primero --"}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Tipo de Mantenimiento
                  </label>
                  <GenericSelect
                    value={regTipo}
                    onChange={setRegTipo}
                    options={[
                      { id: "preventivo", nombre: "Preventivo" },
                      { id: "correctivo", nombre: "Correctivo" },
                      { id: "limpieza", nombre: "Limpieza y Lubricación" },
                      { id: "ajuste", nombre: "Ajuste / Calibración" },
                      { id: "revision", nombre: "Revisión General" },
                    ]}
                    placeholder="-- Seleccionar Tipo --"
                    showSearch={false}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Fecha de Intervención
                  </label>
                  <input
                    type="date"
                    value={regFecha}
                    onChange={(e) => setRegFecha(e.target.value)}
                    className="w-full text-sm font-semibold px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:border-brand-500 focus:bg-white transition-all"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Observación General
                  </label>
                  <textarea
                    value={regObservacion}
                    onChange={(e) => setRegObservacion(e.target.value)}
                    rows={4}
                    placeholder="Escriba comentarios generales sobre el mantenimiento..."
                    className="w-full text-sm font-medium px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:border-brand-500 focus:bg-white transition-all resize-none"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={guardandoMantenimiento || regPiezasInstaladas.length === 0}
                    className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold text-white shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      guardandoMantenimiento || regPiezasInstaladas.length === 0
                        ? "bg-slate-300 shadow-none cursor-not-allowed"
                        : "bg-brand-600 hover:bg-brand-700 shadow-brand-100"
                    }`}
                  >
                    {guardandoMantenimiento ? "Guardando..." : "Guardar Mantenimiento"}
                  </button>
                  <p className="text-xs text-slate-400 text-center mt-2 italic">
                    Técnico responsable: <span className="font-bold text-slate-600">{user}</span>
                  </p>

                  {esAdmin && equipos.length > 0 && (
                    <div className="flex items-center justify-between border-t border-slate-100 mt-3 pt-3">
                      <button
                        type="button"
                        onClick={irAlEquipoAnterior}
                        className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-brand-600 transition-colors p-1 px-2 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        <ChevronLeft size={16} />
                        <span>Anterior</span>
                      </button>
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                        Equipos ({equipos.findIndex((c) => c.id.toString() === regEquipoId) + 1} / {equipos.length})
                      </span>
                      <button
                        type="button"
                        onClick={irAlSiguienteEquipo}
                        className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-brand-600 transition-colors p-1 px-2 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        <span>Siguiente</span>
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </form>
            </div>

            {/* Selector de Detalle Piezas Derecha */}
            <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
              <h3 className="text-base font-black text-slate-800 border-b border-slate-100 pb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers size={16} className="text-brand-500" />
                  <span>Intervención Detallada de Piezas</span>
                </div>
                {esAdmin && regEquipoId && regPiezasInstaladas.length > 0 && (
                  <button
                    onClick={() => inicializarPiezasEquipo(Number(regEquipoId), "registro")}
                    className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold rounded-lg transition-all"
                  >
                    Sincronizar Catálogo
                  </button>
                )}
              </h3>

              {!regEquipoId ? (
                <div className="flex flex-col items-center justify-center min-h-[30vh] text-slate-400 text-center p-6 border border-dashed border-slate-200 rounded-2xl">
                  <Wrench size={32} className="text-slate-300 mb-2 animate-bounce" />
                  <p className="text-sm font-bold">Seleccione un equipo a la izquierda para cargar sus piezas</p>
                  <p className="text-xs text-slate-400 mt-1">El listado de piezas se cargará automáticamente según el modelo del equipo.</p>
                </div>
              ) : cargandoRegPiezas ? (
                <div className="flex flex-col items-center justify-center min-h-[30vh] text-slate-400">
                  <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mb-2" />
                  <p className="text-sm font-bold">Cargando piezas del equipo...</p>
                </div>
              ) : regPiezasInstaladas.length === 0 ? (
                <div className="flex flex-col items-center justify-center min-h-[30vh] text-slate-400 text-center p-6 border border-dashed border-slate-200 rounded-2xl space-y-3">
                  <AlertTriangle size={32} className="text-amber-500" />
                  <div>
                    <p className="text-sm font-bold text-slate-700">Este equipo no tiene piezas instaladas/sincronizadas</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm">
                      Para registrar un mantenimiento, primero debemos mapear las piezas de su catálogo.
                    </p>
                  </div>
                  {esAdmin && (
                    <button
                      onClick={() => inicializarPiezasEquipo(Number(regEquipoId), "registro")}
                      className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-bold shadow-md cursor-pointer transition-all"
                    >
                      Inicializar Piezas del Catálogo
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                  <div className="bg-brand-50/50 border border-brand-100 rounded-xl p-3 flex gap-2.5 items-start">
                    <Info size={16} className="text-brand-500 shrink-0 mt-0.5" />
                    <p className="text-xs text-brand-700 leading-normal">
                      <strong>Nota sobre la acción "Cambio":</strong> Si selecciona "Cambio" en una pieza, el sistema dará de baja la pieza actual y registrará una nueva con fecha de instalación actual, reiniciando su conteo de vida útil automáticamente al guardar este formulario.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {regPiezasInstaladas.map((pieza) => {
                      const seleccion = regAcciones[pieza.piezaId] || { accion: "ninguna", observacion: "" };

                      return (
                        <div
                          key={pieza.id}
                          className={`p-3 rounded-xl border transition-all ${
                            seleccion.accion !== "ninguna"
                              ? "bg-slate-50/80 border-brand-300 shadow-xs"
                              : "bg-white border-slate-100 hover:border-slate-200"
                          }`}
                        >
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                            {/* Info de Pieza */}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                {pieza.itemNumero && (
                                  <span className="bg-slate-100 text-slate-700 font-bold px-1.5 py-0.5 rounded-sm text-[11px]">
                                    Item {pieza.itemNumero}
                                  </span>
                                )}
                                <span className="text-sm font-black text-slate-800 truncate">{pieza.nombre}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                                <span>Código: <strong className="text-slate-500 font-semibold">{pieza.codigoParte}</strong></span>
                                <span>•</span>
                                <span>Días transcurridos: <strong className="text-slate-500 font-semibold">{pieza.diasTranscurridos}</strong> / {pieza.duracionDias} días</span>
                              </div>
                            </div>

                            {/* Controles de Acción */}
                            <div className="flex items-center gap-2 shrink-0">
                              <select
                                value={seleccion.accion}
                                onChange={(e) =>
                                  setRegAcciones({
                                    ...regAcciones,
                                    [pieza.piezaId]: { ...seleccion, accion: e.target.value },
                                  })
                                }
                                className={`text-xs font-bold px-2 py-1.5 border rounded-lg focus:outline-none transition-all ${
                                  seleccion.accion === "cambio"
                                    ? "bg-emerald-50 border-emerald-300 text-emerald-700 focus:border-emerald-500"
                                    : seleccion.accion !== "ninguna"
                                    ? "bg-brand-50 border-brand-300 text-brand-700 focus:border-brand-500"
                                    : "bg-white border-slate-200 focus:border-brand-500"
                                }`}
                              >
                                <option value="ninguna">Ninguna acción</option>
                                <option value="cambio">Cambio (Reemplazo)</option>
                                <option value="reparacion">Reparación</option>
                                <option value="limpieza">Limpieza / Engrase</option>
                                <option value="ajuste">Ajuste / Apriete</option>
                                <option value="revision">Revisión técnica</option>
                              </select>
                            </div>
                          </div>

                          {/* Campo de observaciones específicas para la pieza (sólo si se intervino) */}
                          {seleccion.accion !== "ninguna" && (
                            <div className="mt-2.5 pt-2.5 border-t border-dashed border-slate-200">
                              <input
                                type="text"
                                value={seleccion.observacion}
                                onChange={(e) =>
                                  setRegAcciones({
                                    ...regAcciones,
                                    [pieza.piezaId]: { ...seleccion, observacion: e.target.value },
                                  })
                                }
                                placeholder="Observación específica de esta pieza (ej. Se detectó desgaste leve)..."
                                className="w-full text-xs font-medium px-3 py-1.5 border border-slate-200 bg-white rounded-lg focus:outline-none focus:border-brand-500 focus:bg-white transition-all"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PESTAÑA: ESTADO DE EQUIPOS (PIEZAS) */}
        {activeTab === "estado" && (
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <ListFilter size={18} className="text-brand-500" />
                <h3 className="text-base font-black text-slate-800">
                  Estado de Vida Útil de Piezas por Equipo
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <GenericSelect
                  value={estadoUbicacionId}
                  onChange={setEstadoUbicacionId}
                  options={ubicaciones}
                  placeholder="-- Filtrar Ubicación --"
                  searchPlaceholder="Buscar ubicación..."
                />

                <SearchableSelect
                  value={estadoEquipoId}
                  onChange={setEstadoEquipoId}
                  options={equiposFiltradosEstado}
                  placeholder={estadoUbicacionId ? "-- Seleccionar Equipo --" : "-- Ubicación primero --"}
                />

                {esAdmin && estadoEquipoId && estadoPiezas.length > 0 && (
                  <button
                    onClick={() => inicializarPiezasEquipo(Number(estadoEquipoId), "estado")}
                    className="px-3 py-1.5 text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold rounded-lg transition-all"
                  >
                    Sincronizar Piezas
                  </button>
                )}
              </div>
            </div>

            {!estadoEquipoId ? (
              <div className="flex flex-col items-center justify-center min-h-[35vh] text-slate-400 text-center p-6">
                <ShieldAlert size={36} className="text-slate-300 mb-2" />
                <p className="text-sm font-bold">Seleccione un equipo arriba para visualizar sus componentes activos</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Podrá revisar la vida útil restante, fecha de instalación y alertas de desgaste preventivas.
                </p>
              </div>
            ) : cargandoEstadoPiezas ? (
              <div className="flex flex-col items-center justify-center min-h-[35vh] text-slate-400">
                <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mb-2" />
                <p className="text-sm font-bold">Evaluando estado de componentes...</p>
              </div>
            ) : estadoPiezas.length === 0 ? (
              <div className="flex flex-col items-center justify-center min-h-[35vh] text-slate-400 text-center p-6 space-y-3">
                <AlertTriangle size={32} className="text-amber-500" />
                <div>
                  <p className="text-sm font-bold text-slate-700">Este equipo no tiene ninguna pieza instalada</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm">
                    No hay registro de piezas para calcular vida útil. Proceda a inicializarlas usando el botón inferior.
                  </p>
                </div>
                {esAdmin && (
                  <button
                    onClick={() => inicializarPiezasEquipo(Number(estadoEquipoId), "estado")}
                    className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-bold shadow-md cursor-pointer transition-all"
                  >
                    Inicializar Piezas del Catálogo
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {estadoPiezas.map((p) => {
                  let progressColor = "bg-emerald-500";
                  let borderCard = "border-slate-100";
                  let textBadge = "text-emerald-700 bg-emerald-50 border border-emerald-100";
                  let alertText = "Correcto";

                  if (p.estadoSalud === "critico") {
                    progressColor = "bg-rose-500";
                    borderCard = "border-rose-200 bg-rose-50/5";
                    textBadge = "text-rose-700 bg-rose-50 border border-rose-100 animate-pulse";
                    alertText = "Reemplazo requerido";
                  } else if (p.estadoSalud === "advertencia") {
                    progressColor = "bg-amber-500";
                    borderCard = "border-amber-200 bg-amber-50/5";
                    textBadge = "text-amber-700 bg-amber-50 border border-amber-100";
                    alertText = "Desgaste alto";
                  }

                  return (
                    <div
                      key={p.id}
                      className={`p-4 rounded-2xl border ${borderCard} shadow-xs flex flex-col justify-between space-y-3 transition-all hover:shadow-sm`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-black text-slate-800 line-clamp-2">{p.nombre}</h4>
                          <span className={`text-[11px] font-black uppercase px-2 py-0.5 rounded-md tracking-wider shrink-0 ${textBadge}`}>
                            {alertText}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 font-medium">
                          Código: <span className="font-bold text-slate-600">{p.codigoParte}</span>
                          {p.itemNumero && ` • Item ${p.itemNumero}`}
                        </div>
                      </div>

                      {/* Barra de Progreso */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-400">Desgaste</span>
                          <span className="text-slate-700">{p.porcentajeUso}%</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full ${progressColor}`} style={{ width: `${p.porcentajeUso}%` }} />
                        </div>
                      </div>

                      {/* Detalles Temporales */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                        <div>
                          <span className="text-slate-400 block font-medium">Instalado el</span>
                          <span className="text-slate-700 font-bold">
                            {new Date(p.fechaInstalacion).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-center">
                          <span className="text-slate-400 block font-medium">Días transcurridos</span>
                          <span className="text-slate-700 font-bold">
                            {p.diasTranscurridos} días
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-400 block font-medium">Días restantes</span>
                          <span className={`font-black ${p.estadoSalud === "critico" ? "text-rose-600" : "text-slate-700"}`}>
                            {p.diasRestantes === 9999 ? "N/A" : `${p.diasRestantes} días`}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* PESTAÑA: HISTORIAL GENERAL DE MANTENIMIENTO */}
        {activeTab === "historial" && (
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <h3 className="text-base font-black text-slate-800 flex items-center gap-2">
                <History size={18} className="text-brand-500" />
                <span>Historial de Intervenciones</span>
              </h3>
              
              <button
                onClick={() => setMostrarFiltrosHistorial(!mostrarFiltrosHistorial)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  mostrarFiltrosHistorial
                    ? "bg-brand-50 border-brand-200 text-brand-700 shadow-xs"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <ListFilter size={14} />
                <span>{mostrarFiltrosHistorial ? "Ocultar Filtros" : "Mostrar Filtros"}</span>
              </button>
            </div>

            {/* Controles de Filtros Avanzados */}
            {mostrarFiltrosHistorial && (
              <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end animate-in fade-in slide-in-from-top-2 duration-200">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Filtrar por Equipo
                  </label>
                  <SearchableSelect
                    value={filtroHistorialEquipoId}
                    onChange={setFiltroHistorialEquipoId}
                    options={equipos}
                    placeholder="-- Todos --"
                  />
                </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Filtrar por Modelo
                </label>
                <GenericSelect
                  value={filtroHistorialModeloId}
                  onChange={setFiltroHistorialModeloId}
                  options={modelos}
                  placeholder="-- Todos --"
                  searchPlaceholder="Buscar modelo..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Filtrar por Ubicación
                </label>
                <GenericSelect
                  value={filtroHistorialUbicacionId}
                  onChange={setFiltroHistorialUbicacionId}
                  options={ubicaciones}
                  placeholder="-- Todas --"
                  searchPlaceholder="Buscar ubicación..."
                />
              </div>

              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Desde
                  </label>
                  <input
                    type="date"
                    value={filtroHistorialFechaInicio}
                    onChange={(e) => setFiltroHistorialFechaInicio(e.target.value)}
                    className="w-full text-xs font-semibold px-2 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-brand-500 transition-all h-[38px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Hasta
                  </label>
                  <input
                    type="date"
                    value={filtroHistorialFechaFin}
                    onChange={(e) => setFiltroHistorialFechaFin(e.target.value)}
                    className="w-full text-xs font-semibold px-2 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-brand-500 transition-all h-[38px]"
                  />
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={limpiarFiltrosHistorial}
                  className="w-full py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm font-bold rounded-xl transition-all cursor-pointer h-[38px] flex items-center justify-center"
                >
                  Limpiar Filtros
                </button>
              </div>
            </div>
          )}

            {cargandoHistorial ? (
              <div className="flex flex-col items-center justify-center min-h-[30vh] text-slate-400">
                <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mb-2" />
                <p className="text-sm font-bold">Cargando bitácora de mantenimientos...</p>
              </div>
            ) : historialFiltrado.length === 0 ? (
              <div className="flex flex-col items-center justify-center min-h-[30vh] text-slate-400 text-center p-6 border border-dashed border-slate-200 rounded-2xl">
                <History size={32} className="text-slate-300 mb-2" />
                <p className="text-sm font-bold">No se encontraron mantenimientos registrados</p>
                <p className="text-xs text-slate-400 mt-0.5">Reporte intervenciones o cambie los filtros para ver los registros aquí.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {historialFiltrado.map((m) => {
                  const isExpanded = expandedMaintId === m.id;
                  return (
                    <div
                      key={m.id}
                      className="border border-slate-100 rounded-2xl overflow-hidden hover:border-slate-200 transition-all bg-white"
                    >
                      {/* Cabecera de fila de mantenimiento */}
                      <div
                        onClick={() => setExpandedMaintId(isExpanded ? null : m.id)}
                        className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/50 select-none"
                      >
                        <div className="flex items-center gap-3">
                          <div className="bg-brand-50 text-brand-600 p-2 rounded-xl">
                            <Wrench size={18} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-black text-slate-800">Equipo: {m.equipo.codigo}</span>
                              <span className="bg-slate-100 text-slate-600 text-[11px] font-extrabold uppercase px-2 py-0.5 rounded">
                                {m.tipo}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400 mt-0.5">
                              <span className="flex items-center gap-1">
                                <Calendar size={10} />
                                {new Date(m.fecha).toLocaleDateString()}
                              </span>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <User size={10} />
                                {m.usuario.user}
                              </span>
                              <span>•</span>
                              <span>Modelo: {m.equipo.modelo.nombre}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <span className="text-sm font-bold text-brand-600">
                            {isExpanded ? "Ocultar Detalles" : "Ver Detalles"}
                          </span>
                        </div>
                      </div>

                      {/* Sub-fila detallada (Expandible) */}
                      {isExpanded && (
                        <div className="bg-slate-50/60 border-t border-slate-100 p-4 space-y-4">
                          {m.observacionGeneral && (
                            <div className="bg-white border border-slate-100 p-3 rounded-xl">
                              <span className="text-xs text-slate-400 block font-bold uppercase tracking-wider">
                                Observación General
                              </span>
                              <p className="text-sm text-slate-700 mt-1 font-medium leading-relaxed">
                                {m.observacionGeneral}
                              </p>
                            </div>
                          )}

                          <div className="space-y-2">
                            <span className="text-xs text-slate-400 block font-bold uppercase tracking-wider">
                              Detalle de piezas intervenidas ({m.detalles.length})
                            </span>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {m.detalles.map((d) => {
                                let badgeColor = "bg-brand-100 text-brand-700";
                                if (d.accion === "cambio") badgeColor = "bg-emerald-100 text-emerald-700";
                                if (d.accion === "limpieza") badgeColor = "bg-indigo-100 text-indigo-700";
                                if (d.accion === "reparacion") badgeColor = "bg-amber-100 text-amber-700";

                                return (
                                  <div
                                    key={d.id}
                                    className="bg-white border border-slate-100 rounded-xl p-3 flex flex-col justify-between"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="text-sm font-black text-slate-800 leading-tight">
                                        {d.pieza.nombre}
                                      </span>
                                      <span className={`text-[11px] font-extrabold uppercase px-1.5 py-0.5 rounded shrink-0 ${badgeColor}`}>
                                        {d.accion}
                                      </span>
                                    </div>
                                    
                                    <div className="text-xs text-slate-400 mt-1">
                                      Código: <span className="font-semibold text-slate-500">{d.pieza.codigoParte}</span>
                                    </div>

                                    {d.observacion && (
                                      <div className="mt-2 text-xs bg-slate-55 p-1.5 rounded text-slate-600 italic">
                                        "{d.observacion}"
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* PESTAÑA: CATÁLOGO DE PIEZAS */}
        {activeTab === "catalogo" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Formulario Crear/Editar Pieza - SOLO ADMIN */}
            {esAdmin && (
              <div className="lg:col-span-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4">
                <h3 className="text-base font-black text-slate-800 border-b border-slate-100 pb-2 flex items-center gap-2">
                  <Settings size={16} className="text-brand-500" />
                  <span>{editPiezaId ? "Editar Pieza del Catálogo" : "Agregar Pieza al Catálogo"}</span>
                </h3>

                <form onSubmit={handleGuardarPieza} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Modelo de Equipo
                    </label>
                    <GenericSelect
                      value={nuevaPiezaModeloId}
                      onChange={setNuevaPiezaModeloId}
                      options={modelos}
                      placeholder="-- Seleccionar Modelo --"
                      searchPlaceholder="Buscar modelo..."
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Nombre de la Pieza / Parte
                    </label>
                    <input
                      type="text"
                      value={nuevaPiezaNombre}
                      onChange={(e) => setNuevaPiezaNombre(e.target.value)}
                      placeholder="Ej. RESORTE DE VÁLVULA DE ESCAPE"
                      className="w-full text-sm font-semibold px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:border-brand-500 focus:bg-white transition-all"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Código de Parte (Fijo)
                    </label>
                    <input
                      type="text"
                      value={nuevaPiezaCodigo}
                      onChange={(e) => setNuevaPiezaCodigo(e.target.value)}
                      placeholder="Ej. 2CAR-MO-VED-A"
                      className="w-full text-sm font-semibold px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:border-brand-500 focus:bg-white transition-all"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Ítem Despiece (#)
                      </label>
                      <input
                        type="number"
                        value={nuevaPiezaItem}
                        onChange={(e) => setNuevaPiezaItem(e.target.value)}
                        placeholder="Ej. 1"
                        className="w-full text-sm font-semibold px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:border-brand-500 focus:bg-white transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Duración (días)
                      </label>
                      <input
                        type="number"
                        value={nuevaPiezaDuracion}
                        onChange={(e) => setNuevaPiezaDuracion(e.target.value)}
                        placeholder="Ej. 60"
                        className="w-full text-sm font-semibold px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:outline-none focus:border-brand-500 focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    {editPiezaId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditPiezaId(null);
                          setNuevaPiezaNombre("");
                          setNuevaPiezaCodigo("");
                          setNuevaPiezaItem("");
                          setNuevaPiezaDuracion("");
                        }}
                        className="w-1/2 py-2 border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-bold text-slate-600 transition-all cursor-pointer text-center"
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={guardandoPieza}
                      className={`py-2 px-4 rounded-xl text-sm font-bold text-white shadow-md transition-all flex items-center justify-center gap-1 cursor-pointer ${
                        editPiezaId ? "w-1/2" : "w-full"
                      } ${
                        guardandoPieza ? "bg-slate-300 shadow-none cursor-not-allowed" : "bg-brand-600 hover:bg-brand-700 shadow-brand-100"
                      }`}
                    >
                      <Plus size={14} />
                      <span>{editPiezaId ? "Actualizar" : "Registrar Pieza"}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Listado de Piezas del Catálogo */}
            <div className={`${esAdmin ? "lg:col-span-2" : "lg:col-span-3"} bg-white p-5 rounded-2xl border border-slate-100 shadow-xs space-y-4`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-2">
                <h3 className="text-base font-black text-slate-800 flex items-center gap-2">
                  <BookOpen size={16} className="text-brand-500" />
                  <span>Maestro de Piezas del Catálogo</span>
                </h3>

                <div className="flex items-center gap-2">
                  {esAdmin && (
                    <button
                      onClick={() => setMostrarModalMapeo(true)}
                      className="px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold transition-all border border-indigo-200 cursor-pointer flex items-center gap-1.5 shadow-sm h-[32px]"
                    >
                      <Settings size={13} />
                      <span>Mapear Checklist a Piezas</span>
                    </button>
                  )}
                  <select
                    value={filtroModeloId}
                    onChange={(e) => setFiltroModeloId(e.target.value)}
                    className="text-xs font-semibold px-2 py-1.5 border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-brand-500 focus:bg-white transition-all cursor-pointer"
                  >
                    <option value="">Filtrar modelo (Todos)</option>
                    {modelos.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {cargandoCatalogo ? (
                <div className="flex flex-col items-center justify-center min-h-[30vh] text-slate-400">
                  <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mb-2" />
                  <p className="text-sm font-bold">Cargando catálogo maestro...</p>
                </div>
              ) : catalogoPiezas.length === 0 ? (
                <div className="flex flex-col items-center justify-center min-h-[30vh] text-slate-400 text-center p-6 border border-dashed border-slate-200 rounded-2xl">
                  <BookOpen size={32} className="text-slate-300 mb-2" />
                  <p className="text-sm font-bold">No hay piezas catalogadas</p>
                  <p className="text-xs text-slate-400 mt-0.5">{esAdmin ? "Use el formulario a la izquierda para cargar los repuestos oficiales." : "No hay repuestos registrados en el catálogo."}</p>
                </div>
              ) : (
                <TablaDesplazable>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-xs">
                        <th className="py-2.5 px-3">Modelo</th>
                        <th className="py-2.5 px-3">Ítem / Pieza</th>
                        <th className="py-2.5 px-3">Código Parte</th>
                        <th className="py-2.5 px-3 text-center">Duración (Días)</th>
                        {esAdmin && <th className="py-2.5 px-3 text-right">Acciones</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {catalogoPiezas.map((pieza) => (
                        <tr key={pieza.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 px-3">
                            <span className="bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded text-xs">
                              {pieza.modelo.nombre}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              {pieza.itemNumero && (
                                <span className="bg-slate-50 text-slate-500 text-xs font-black border border-slate-200/50 px-1 rounded">
                                  {pieza.itemNumero}
                                </span>
                              )}
                              <span className="text-slate-800 font-bold text-sm">{pieza.nombre}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-500 font-mono font-bold text-xs">
                            {pieza.codigoParte}
                          </td>
                          <td className="py-3 px-3 text-center text-slate-600 font-bold text-xs">
                            {pieza.duracionDias ? `${pieza.duracionDias} días` : "N/A"}
                          </td>
                          {esAdmin && (
                            <td className="py-3 px-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => iniciarEditarPieza(pieza)}
                                  className="p-1 hover:bg-slate-100 text-slate-500 hover:text-brand-600 rounded transition-colors cursor-pointer"
                                  title="Editar Pieza"
                                >
                                  <Settings size={14} />
                                </button>
                                <button
                                  onClick={() => eliminarPieza(pieza.id)}
                                  className="p-1 hover:bg-slate-100 text-slate-500 hover:text-rose-600 rounded transition-colors cursor-pointer"
                                  title="Eliminar Pieza"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TablaDesplazable>
              )}
            </div>
          </div>
        )}
        {mostrarModalMapeo && (
          <MapeoModal onClose={() => setMostrarModalMapeo(false)} />
        )}
      </div>
    </div>
  );
}
