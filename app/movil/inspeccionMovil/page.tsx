"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Play,
  RotateCcw,
  Check,
  X as XIcon,
  Home,
  Search,
  PauseCircle,
  Ban,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import PanelPlanoInspeccion from "@/app/components/despiece/PanelPlanoInspeccion";
import SelectorPiezasFalla from "@/app/components/despiece/SelectorPiezasFalla";
import ResumenEquipo, { type FallaResumen } from "@/app/components/despiece/ResumenEquipo";
import { useInspeccionGuiada } from "@/app/components/despiece/useInspeccionGuiada";
import { desplazarBajo } from "@/app/components/despiece/useMedia";
import type { EstadoPieza } from "@/lib/despiece";
import { VALOR_NA } from "@/lib/respuestas";
import { borradorPendiente, descartarJornada, registrarBorrador, resultadoServidor, sincronizar, type Borrador } from "@/lib/borradores";
import { useAutoguardado, useCambiosEquipo } from "@/app/components/jornada/useAutoguardado";
import { BotonMenu } from "@/app/components/CajonMenu";
import JornadasAbiertas, { IndicadorGuardado } from "@/app/components/jornada/JornadasAbiertas";
import { DialogoCancelarJornada, DialogoConfirmar } from "@/app/components/jornada/Dialogos";
import {
  cancelarJornada,
  continuarJornada,
  pausarJornada,
  type JornadaAbierta,
  type JornadaInspeccion,
} from "@/app/components/jornada/acciones";

type ChecklistItem = {
  id: number;
  nombre: string;
  descripcion: string | null;
  tipo: string;
  orden: number;
  critico: boolean;
  obligatorio: boolean;
};

type Equipo = {
  id: number;
  codigo: string;
  serie: string | null;
  modeloId: number;
  modelo: { nombre: string };
  descripcion: string | null;
  orden: number;
};

type Ubicacion = {
  id: number;
  nombre: string;
};

type Jornada = JornadaInspeccion;

type RespuestaForm = {
  itemId: number;
  estado: string;
  observacion: string;
};

export default function InspeccionMovilPage() {
  const router = useRouter();
  const authId = useAuthStore((state) => state.id);
  const authRole = useAuthStore((state) => state.role);
  const topRef = useRef<HTMLDivElement>(null);

  // Pasos: "inicio" | "inspeccionando" | "cierre" | "resumen"
  const [paso, setPaso] = useState<"inicio" | "inspeccionando" | "cierre" | "resumen">("inicio");

  // Datos
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [ubicacionSeleccionada, setUbicacionSeleccionada] = useState<string>("");
  const [jornada, setJornada] = useState<Jornada | null>(null);

  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [equipoActualIdx, setEquipoActualIdx] = useState<number>(0);

  // Formulario del equipo actual
  const [respuestas, setRespuestas] = useState<Record<number, RespuestaForm>>({});
  const [observacionEquipo, setObservacionEquipo] = useState<string>("");

  // Cierre de jornada
  const [observacionGeneral, setObservacionGeneral] = useState<string>("");

  // Buscador de Equipos
  const [mostrarBuscador, setMostrarBuscador] = useState(false);
  const [terminoBusqueda, setTerminoBusqueda] = useState("");
  // Estado de cada equipo en la jornada: completo o borrador (autoguardado a medias)
  const [estadoEquipos, setEstadoEquipos] = useState<Record<number, "completa" | "borrador">>({});
  // Equipo cuyas respuestas ya se cargaron (antes de eso no se autoguarda)
  const [equipoCargado, setEquipoCargado] = useState<number | null>(null);
  const autoguardado = useAutoguardado();
  const [dialogo, setDialogo] = useState<"pausar" | "cancelar" | null>(null);
  const [accionEnCurso, setAccionEnCurso] = useState(false);
  const [errorDialogo, setErrorDialogo] = useState("");
  const [aviso, setAviso] = useState("");
  const [tengoEnProgreso, setTengoEnProgreso] = useState(false);

  // Estados UI
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensajeError, setMensajeError] = useState("");

  // Inspección guiada sobre el despiece del modelo (si tiene plano)
  const filaRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const cabeceraRef = useRef<HTMLDivElement>(null);
  const [fallasGuardadas, setFallasGuardadas] = useState<{
    equipoId: number;
    lista: { itemId: number; piezaId: number; observacion: string | null; foto: string | null }[];
  } | null>(null);
  const [resumen, setResumen] = useState<{
    codigo: string;
    estados: Map<number, EstadoPieza>;
    fallas: FallaResumen[];
    esUltimo: boolean;
  } | null>(null);
  const guiada = useInspeccionGuiada({
    equipo: equipos[equipoActualIdx],
    checklist,
    respuestas,
    fallasGuardadas,
    onIrA: (itemId) => desplazarBajo(filaRefs.current[itemId], cabeceraRef.current),
  });


  // Desplazar al inicio de la página al cambiar de equipo
  useEffect(() => {
    if (topRef.current) {
      topRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [equipoActualIdx]);

  const abrirJornada = async (j: Jornada) => {
    setJornada(j);
    setAviso("");
    await cargarJornadaDatos(j);
  };

  const cargarJornadaDatos = async (j: Jornada) => {
    const jornadaId = j.id;
    const ubId = j.ubicacionId;
    setCargando(true);
    setMensajeError("");
    try {
      const resCan = await fetch("/api/equipos");
      const dataCan = await resCan.json();
      const listadoEquipos = (dataCan.equipos || dataCan || [])
        .filter((c: any) => c.ubicacionId === ubId && c.estado.toLowerCase() !== "inactivo")
        .sort((a: any, b: any) => a.orden - b.orden);

      setEquipos(listadoEquipos);

      const resCheck = await fetch(`/api/ubicacion-checklist?ubicacionId=${ubId}`);
      const dataCheck = await resCheck.json();
      const itemsCheck = (dataCheck || []).map((assoc: any) => assoc.item);

      setChecklist(itemsCheck);

      const resInspList = await fetch(`/api/inspecciones?jornadaId=${jornadaId}`);
      const dataInspList = await resInspList.json();
      const estados: Record<number, "completa" | "borrador"> = {};
      for (const ins of dataInspList || []) estados[ins.equipoId] = ins.completa ? "completa" : "borrador";
      setEstadoEquipos(estados);

      // Retomar donde quedó; si no se sabe, en el primer equipo sin completar
      const primerIncompleto = listadoEquipos.findIndex((c: Equipo) => estados[c.id] !== "completa");
      const dondeQuedo = listadoEquipos.findIndex((c: Equipo) => c.id === j.equipoActualId);

      if (primerIncompleto === -1 && listadoEquipos.length > 0) {
        setEquipoActualIdx(listadoEquipos.length - 1);
        setPaso("cierre");
      } else {
        setEquipoActualIdx(dondeQuedo !== -1 ? dondeQuedo : Math.max(0, primerIncompleto));
        setPaso("inspeccionando");
      }
    } catch {
      setMensajeError("Error al cargar los equipos y checklist.");
    } finally {
      setCargando(false);
    }
  };

  // Carga inicial
  useEffect(() => {
    const inicializar = async () => {
      setCargando(true);
      try {
        const resUbs = await fetch("/api/ubicaciones");
        const dataUbs = await resUbs.json();
        const ubsActivas = (dataUbs || []).filter((u: any) => u.activo);
        setUbicaciones(ubsActivas);
        if (ubsActivas.length > 0) {
          setUbicacionSeleccionada(String(ubsActivas[0].id));
        }

        // Desde el inicio móvil (?jornada=ID): se continúa esa jornada
        const pedida = Number(new URLSearchParams(window.location.search).get("jornada"));
        if (pedida) {
          window.history.replaceState(null, "", window.location.pathname);
          await abrirJornada(await continuarJornada(pedida));
        }
      } catch (err) {
        if (err instanceof Error && err.message) {
          setMensajeError(err.message);
          return;
        }
        setMensajeError("Error al iniciar el módulo de inspección.");
      } finally {
        setCargando(false);
      }
    };

    if (authId) {
      void inicializar();
    } else {
      router.push("/login");
    }
  }, [authId, router]);

  useEffect(() => {
    const cargarRespuestasEquipo = async () => {
      if (!jornada || !equipos[equipoActualIdx]) return;
      setCargando(true);
      setMensajeError("");
      try {
        const equipoId = equipos[equipoActualIdx].id;
        // Lo que quedó en el dispositivo sin confirmar es más reciente que el servidor
        const local = borradorPendiente(jornada.id, equipoId);
        let data = local;
        if (!local) {
          const res = await fetch(`/api/inspecciones?jornadaId=${jornada.id}&equipoId=${equipoId}`);
          data = await res.json();
        }

        setFallasGuardadas({ equipoId, lista: data?.piezasFalla ?? [] });
        setEquipoCargado(equipoId);
        if (data) {
          setObservacionEquipo(data.observacion || "");
          const mapaRespuestas: Record<number, RespuestaForm> = {};
          data.respuestas.forEach((r: any) => {
            mapaRespuestas[r.itemId] = {
              itemId: r.itemId,
              estado: r.estado,
              observacion: r.observacion || "",
            };
          });
          setRespuestas(mapaRespuestas);
        } else {
          setObservacionEquipo("");
          setRespuestas({});
        }
      } catch {
        setMensajeError("Error al cargar respuestas previas. Revisa la conexión y vuelve a abrir el equipo.");
      } finally {
        setCargando(false);
      }
    };

    if (paso === "inspeccionando" && equipos.length > 0) {
      void cargarRespuestasEquipo();
    }
  }, [equipoActualIdx, paso, equipos, jornada]);

  const iniciarJornada = async () => {
    if (!ubicacionSeleccionada) return;
    setCargando(true);
    setMensajeError("");
    try {
      const res = await fetch("/api/jornadas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ubicacionId: Number(ubicacionSeleccionada) }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al iniciar la jornada");
      }

      await abrirJornada(await res.json());
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : "Error al iniciar");
      setCargando(false);
    }
  };

  // Obligatorios (no texto) sin responder del equipo actual
  const obligatoriosSinResponder = checklist.filter((item) => {
    const resp = respuestas[item.id];
    if (item.tipo === "text") return false;
    if (!item.obligatorio) return false;
    return !resp || !resp.estado;
  });

  const borradorActual = (completa: boolean, piezasFalla = guiada.fallasParaGuardar): Borrador | null => {
    const equipo = equipos[equipoActualIdx];
    if (!jornada || !equipo) return null;
    return {
      jornadaId: jornada.id,
      equipoId: equipo.id,
      observacion: observacionEquipo,
      respuestas: checklist.map((item) => ({
        itemId: item.id,
        estado: respuestas[item.id]?.estado || "",
        observacion: respuestas[item.id]?.observacion || null,
      })),
      piezasFalla,
      completa,
    };
  };

  // Autoguardado: cada cambio del técnico en el equipo cargado
  const equipoEnPantalla = equipos[equipoActualIdx]?.id;
  useCambiosEquipo(
    jornada && paso === "inspeccionando" && equipoCargado === equipoEnPantalla ? `${jornada.id}:${equipoEnPantalla}` : null,
    JSON.stringify([checklist.map((i) => [respuestas[i.id]?.estado ?? "", respuestas[i.id]?.observacion ?? ""]), observacionEquipo, guiada.fallas]),
    () => {
      const completa = obligatoriosSinResponder.length === 0 && guiada.piezasPorMarcar === 0;
      const b = borradorActual(completa);
      if (!b) return;
      registrarBorrador(b);
      setEstadoEquipos((prev) => ({ ...prev, [b.equipoId]: completa ? "completa" : "borrador" }));
    }
  );

  const guardarInspeccionEquipo = async () => {
    if (!jornada || !equipos[equipoActualIdx]) return;

    const incompletas = obligatoriosSinResponder;

    if (incompletas.length > 0) {
      alert("Por favor responde todas las preguntas obligatorias antes de continuar.");
      return;
    }

    // Ítems en falla que revisan varias piezas: hay que marcar cuál falló
    const piezasFalla = guiada.prepararGuardado();
    if (piezasFalla === null) {
      setMensajeError("Marca qué pieza falló en los ítems resaltados en rojo.");
      return;
    }

    setGuardando(true);
    setMensajeError("");
    setAviso("");

    try {
      const equipoId = equipos[equipoActualIdx].id;
      registrarBorrador(borradorActual(true, piezasFalla)!);
      const r = await sincronizar();
      if (!r.ok && !r.sinConexion) throw new Error(r.mensaje);
      if (!r.ok) {
        // Queda en el dispositivo y se envía al volver la señal: se puede seguir
        setAviso("Sin conexión: este equipo quedó guardado en el teléfono y se enviará al volver la señal.");
      } else if (resultadoServidor(jornada.id, equipoId)?.completa === false) {
        throw new Error("El servidor lo guardó como incompleto: faltan preguntas obligatorias (¿cambió el checklist?).");
      }

      setEstadoEquipos((prev) => ({ ...prev, [equipoId]: "completa" }));

      // Con plano: primero el resumen coloreado del equipo
      if (guiada.despiece) {
        setResumen({
          codigo: equipos[equipoActualIdx].codigo,
          estados: guiada.estados,
          fallas: guiada.resumenFallas(piezasFalla),
          esUltimo: equipoActualIdx >= equipos.length - 1,
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        avanzarEquipo();
      }
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setGuardando(false);
    }
  };

  const avanzarEquipo = () => {
    setResumen(null);
    if (equipoActualIdx < equipos.length - 1) {
      setEquipoActualIdx((idx) => idx + 1);
    } else {
      setPaso("cierre");
    }
  };

  const finalizarJornada = async () => {
    if (!jornada) return;
    setGuardando(true);
    setMensajeError("");

    try {
      // Todo lo respondido tiene que estar en el servidor antes de cerrar
      const r = await sincronizar();
      if (!r.ok) throw new Error(r.mensaje);
      const res = await fetch("/api/jornadas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: jornada.id,
          observacionGeneral,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al finalizar");
      }

      descartarJornada(jornada.id);
      setPaso("resumen");
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : "Error al finalizar");
    } finally {
      setGuardando(false);
    }
  };

  const pausarYSalir = async () => {
    if (!jornada) return;
    setAccionEnCurso(true);
    setErrorDialogo("");
    try {
      await pausarJornada(jornada.id, equipos[equipoActualIdx]?.id ?? null);
      router.push("/movil/homeMovil");
    } catch (err) {
      setErrorDialogo(err instanceof Error ? err.message : "No se pudo pausar");
      setAccionEnCurso(false);
    }
  };

  const cancelarEstaJornada = async (motivo: string) => {
    if (!jornada) return;
    setAccionEnCurso(true);
    setErrorDialogo("");
    try {
      await cancelarJornada(jornada.id, motivo);
      setDialogo(null);
      reiniciarFlujo();
      setAviso(`La jornada #${jornada.id} quedó cancelada.`);
    } catch (err) {
      setErrorDialogo(err instanceof Error ? err.message : "No se pudo cancelar");
    } finally {
      setAccionEnCurso(false);
    }
  };

  const continuarDesdeLista = async (j: JornadaAbierta) => {
    setMensajeError("");
    try {
      await abrirJornada(await continuarJornada(j.id));
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : "No se pudo abrir la jornada");
    }
  };

  const abrirDialogo = (d: "pausar" | "cancelar") => {
    setErrorDialogo("");
    setDialogo(d);
  };

  // Con jornada abierta, salir es pausar (con confirmación)
  const salirAlInicio = () => {
    if (jornada && (paso === "inspeccionando" || paso === "cierre")) abrirDialogo("pausar");
    else router.push("/movil/homeMovil");
  };

  const reiniciarFlujo = () => {
    setEquipoCargado(null);
    setEstadoEquipos({});
    setResumen(null);
    setJornada(null);
    setEquipos([]);
    setChecklist([]);
    setEquipoActualIdx(0);
    setRespuestas({});
    setObservacionEquipo("");
    setObservacionGeneral("");
    setPaso("inicio");
  };

  const handleRespuesta = (itemId: number, valor: string) => {
    guiada.alResponder(itemId, respuestas[itemId]?.estado === valor ? "" : valor);
    setRespuestas((prev) => {
      const current = prev[itemId];
      // Toggle: si el valor ya está seleccionado, desmarcarlo
      const nuevoEstado = current?.estado === valor ? "" : valor;
      return {
        ...prev,
        [itemId]: {
          itemId,
          estado: nuevoEstado,
          observacion: current?.observacion || "",
        },
      };
    });
  };

  const handleObservacionItem = (itemId: number, obs: string) => {
    setRespuestas((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        itemId,
        observacion: obs,
      },
    }));
  };

  const getButtonClass = (v: string, itemCritico: boolean, isSelected: boolean) => {
    if (!isSelected) return "bg-white border-slate-200 text-slate-500 hover:bg-slate-50";
    if (itemCritico) {
      if (v === "si" || v === "malo") return "bg-red-600 border-red-600 text-white shadow-xs";
      if (v === "no") return "bg-green-600 border-green-600 text-white shadow-xs";
    } else {
      if (v === "si") return "bg-green-600 border-green-600 text-white shadow-xs";
      if (v === "no") return "bg-slate-700 border-slate-700 text-white shadow-xs";
      if (v === "malo") return "bg-red-600 border-red-600 text-white shadow-xs";
    }
    return "bg-slate-400 border-slate-400 text-white";
  };

  const getSiNoButtonClass = (v: string, itemCritico: boolean, isSelected: boolean) => {
    if (!isSelected) return "bg-white border-slate-200 text-slate-500 hover:bg-slate-50";
    if (itemCritico) {
      if (v === "si") return "bg-red-600 border-red-600 text-white shadow-xs";
      if (v === "no") return "bg-green-600 border-green-600 text-white shadow-xs";
    } else {
      if (v === "si") return "bg-green-600 border-green-600 text-white shadow-xs";
      if (v === "no") return "bg-slate-700 border-slate-700 text-white shadow-xs";
    }
    return "bg-slate-400 border-slate-400 text-white";
  };

  const barraAcciones = (
    <div className="grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={() => abrirDialogo("pausar")}
        className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 active:bg-slate-50"
      >
        <PauseCircle size={16} />
        Pausar y salir
      </button>
      <button
        type="button"
        onClick={() => abrirDialogo("cancelar")}
        className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 active:bg-red-50 active:text-red-600"
      >
        <Ban size={16} />
        Cancelar jornada
      </button>
    </div>
  );

  return (
    <div ref={topRef} className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
      {/* Header móvil */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between shadow-xs">
        <button
          onClick={salirAlInicio}
          className="flex items-center gap-1 text-slate-600 font-bold text-sm min-h-10"
        >
          <ChevronLeft size={18} />
          <span>Atrás</span>
        </button>

        <span className="text-base font-extrabold text-slate-900">
          {paso === "inspeccionando" 
            ? `Equipo ${equipoActualIdx + 1}/${equipos.length}` 
            : paso === "cierre" 
              ? "Cierre de Jornada" 
              : "Inspección"}
        </span>

        {paso === "inicio" ? (
          // Antes de empezar o retomar una jornada: menú completo de la aplicación.
          // Con una jornada abierta queda el botón de inicio, que pide pausarla.
          <BotonMenu className="-mr-2" />
        ) : (
          <button
            onClick={salirAlInicio}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600"
            title="Inicio"
            aria-label="Inicio"
          >
            <Home size={18} />
          </button>
        )}
      </header>

      {/* Contenido Principal */}
      <main className="flex-1 p-4 max-w-md mx-auto w-full space-y-4">
        {mensajeError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {mensajeError}
          </div>
        )}
        {aviso && (
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {aviso}
          </div>
        )}

        {cargando && paso === "inicio" && (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <ClipboardList size={40} className="animate-pulse text-brand-500 mb-2" />
            <p className="text-sm font-semibold">Cargando datos...</p>
          </div>
        )}

        {/* Jornadas pausadas o en progreso para retomar */}
        {paso === "inicio" && (
          <JornadasAbiertas
            miId={authId}
            esAdmin={authRole === "admin"}
            onContinuar={continuarDesdeLista}
            onCargadas={(l) => setTengoEnProgreso(l.some((j) => j.usuarioId === authId && j.estado === "en_progreso"))}
            grande
          />
        )}

        {/* PASO 1: SELECCIONAR UBICACIÓN */}
        {!cargando && paso === "inicio" && (
          <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs space-y-4 text-center">
            <div className="w-12 h-12 bg-brand-50 rounded-full flex items-center justify-center mx-auto text-brand-600 border border-brand-100">
              <MapPin size={24} />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-slate-900">Iniciar Recorrido</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Selecciona la ubicación de trabajo para cargar los equipos correspondientes.
              </p>
            </div>

            <div className="space-y-3">
              <select
                value={ubicacionSeleccionada}
                onChange={(e) => setUbicacionSeleccionada(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-[16px] md:text-sm font-semibold text-slate-700"
              >
                {ubicaciones.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>

              <button
                onClick={iniciarJornada}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-xs transition-all text-sm"
              >
                <Play size={16} />
                <span>Comenzar</span>
              </button>
              {tengoEnProgreso && (
                <p className="text-xs text-slate-400">Tu jornada en progreso quedará pausada y podrás retomarla.</p>
              )}
            </div>
          </div>
        )}

        {/* PASO 2: INSPECCIONANDO EQUIPOS */}
        {!cargando && paso === "inspeccionando" && equipos.length > 0 && (
          <div className="space-y-4">
             {/* Información y Progreso de la Jornada */}
            <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs space-y-3.5">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block leading-none mb-1">Ubicación</span>
                <span className="text-xl font-black text-slate-900 leading-tight block">{jornada?.ubicacion.nombre}</span>
              </div>

              <div className="space-y-2 pt-2.5 border-t border-slate-100">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Progreso</span>
                  <span className="text-base font-extrabold text-slate-700">
                    {equipoActualIdx + 1} de {equipos.length} equipos
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-brand-600 h-full rounded-full transition-all duration-300"
                    style={{ width: `${((equipoActualIdx + 1) / equipos.length) * 100}%` }}
                  />
                </div>
              </div>
              <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <IndicadorGuardado estado={autoguardado} />
                  {jornada && jornada.usuarioId !== authId && (
                    <span className="text-xs text-slate-500 truncate">de {jornada.usuario.user}</span>
                  )}
                </div>
                {barraAcciones}
              </div>
            </div>

            <div ref={cabeceraRef} className="sticky top-[48px] z-20 space-y-2">
            {guiada.despiece ? (
              <div className="bg-white/95 backdrop-blur-xs px-4 py-2.5 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-2 min-w-0">
                  <h3 className="text-2xl font-black text-brand-600 tracking-tight">{equipos[equipoActualIdx].codigo}</h3>
                  <span className="text-sm font-extrabold text-slate-700 truncate">{equipos[equipoActualIdx].modelo.nombre}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTerminoBusqueda("");
                    setMostrarBuscador(true);
                  }}
                  className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-brand-600 transition-colors"
                  title="Buscar equipo"
                >
                  <Search size={18} />
                </button>
              </div>
            ) : (
            <div className="bg-white/95 backdrop-blur-xs p-4 rounded-xl border border-slate-100 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Inspeccionando Equipo</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <h3 className="text-3xl font-black text-brand-600 tracking-tight">
                      {equipos[equipoActualIdx].codigo}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setTerminoBusqueda("");
                        setMostrarBuscador(true);
                      }}
                      className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-brand-600 transition-colors flex items-center justify-center"
                      title="Buscar equipo"
                    >
                      <Search size={16} />
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Modelo</span>
                  <span className="font-extrabold text-slate-800 text-base">{equipos[equipoActualIdx].modelo.nombre}</span>
                </div>
              </div>

              {equipos[equipoActualIdx].serie && (
                <div className="border-t border-slate-50 pt-2 flex justify-between text-sm">
                  <span className="text-slate-400 font-semibold">Nro. Serie:</span>
                  <span className="font-bold text-slate-700">{equipos[equipoActualIdx].serie}</span>
                </div>
              )}
              {/* 
              Descripcion de los equipos en el movil
              {equipos[equipoActualIdx].descripcion && (
                <p className="border-t border-slate-50 pt-2 text-xs text-slate-500 leading-normal line-clamp-2">
                  {equipos[equipoActualIdx].descripcion}
                </p>
              )}
              */}
            </div>
            )}

            {/* Plano del modelo: arriba, plegable, con pellizco para acercar */}
            {guiada.despiece && (
              <PanelPlanoInspeccion
                despiece={guiada.despiece}
                estados={resumen ? resumen.estados : guiada.estados}
                resaltadas={resumen ? [] : guiada.resaltadas}
                enfoque={resumen ? null : guiada.enfoque}
                onMarcadorClick={resumen ? undefined : guiada.alTocarMarcador}
                modo="superior"
                altoPlano="h-[34dvh] min-h-[220px]"
              />
            )}
            </div>

            {resumen && guiada.despiece && (
              <ResumenEquipo
                codigo={resumen.codigo}
                despiece={guiada.despiece}
                fallas={resumen.fallas}
                esUltimo={resumen.esUltimo}
                onContinuar={avanzarEquipo}
                onCorregir={() => setResumen(null)}
              />
            )}

            {!resumen && (<>

            {/* Lista del Checklist Móvil */}
            <div className="space-y-3">
              {checklist.length === 0 ? (
                <p className="text-base text-slate-400 italic text-center py-6">
                  Sin ítems en el checklist para esta ubicación.
                </p>
              ) : (
                checklist.map((item, index) => {
                  const resp = respuestas[item.id];
                  const activeVal = resp?.estado || "";
                  const piezasItem = guiada.piezasDeItem(item.id);
                  const actual = Boolean(guiada.despiece) && guiada.itemActual === item.id;
                  const faltaPieza = guiada.faltan.includes(item.id);
                  const enFalla = guiada.clasificacion[item.id] === "falla";
                  const botonNA = (
                    <button
                      type="button"
                      onClick={() => handleRespuesta(item.id, VALOR_NA)}
                      className={`py-2.5 rounded-lg text-base font-extrabold border transition-all ${
                        activeVal === VALOR_NA
                          ? "bg-graphite-400 border-graphite-400 text-white"
                          : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                      }`}
                    >
                      N/A
                    </button>
                  );

                  return (
                    <div
                      key={item.id}
                      data-item={item.id}
                      ref={(el) => {
                        filaRefs.current[item.id] = el;
                      }}
                      onClick={() => guiada.elegirItem(item.id)}
                      className={`bg-white rounded-xl border shadow-xs p-4 space-y-3.5 transition-colors ${
                        faltaPieza
                          ? "border-red-300 ring-2 ring-red-100"
                          : actual
                            ? "border-brand-300 ring-2 ring-brand-100"
                            : "border-slate-100"
                      }`}
                    >
                      {/* Título de la Pregunta */}
                      <div className="flex gap-2">
                        <span className="text-sm font-bold text-brand-600 bg-brand-50 w-7 h-7 rounded-md flex items-center justify-center border border-brand-100 shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <span className="font-black text-lg text-slate-800 block leading-tight">
                            {item.nombre}
                            {item.obligatorio && <span className="text-red-500 ml-1 text-sm align-super font-black">*</span>}
                          </span>
                          {item.descripcion && (
                            <p className="text-sm text-slate-400 leading-normal mt-0.5">{item.descripcion}</p>
                          )}
                          {guiada.despiece && piezasItem.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 mt-1.5">
                              {piezasItem.map((p) => {
                                const est = guiada.estados.get(p.id) ?? "pendiente";
                                return (
                                  <span
                                    key={p.id}
                                    className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ${
                                      est === "falla"
                                        ? "bg-red-600 text-white"
                                        : est === "ok"
                                          ? "bg-green-600 text-white"
                                          : est === "na"
                                            ? "bg-graphite-400 text-white"
                                            : est === "porDefinir"
                                              ? "bg-white text-red-700 outline-1 outline-dashed outline-red-600"
                                              : "bg-slate-100 text-slate-600"
                                    }`}
                                  >
                                    {p.itemNumero ?? "•"}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Controles de Selección */}
                      <div className="space-y-2.5">
                        {/* Botones de Respuesta */}
                        {(item.tipo === "si_no_malo" || item.tipo === "boolean") && (
                          <div className="grid grid-cols-4 gap-1.5">
                            {["si", "no", "malo"].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => handleRespuesta(item.id, v)}
                                className={`py-2.5 rounded-lg text-base font-extrabold border transition-all uppercase ${getButtonClass(v, item.critico, activeVal === v)}`}
                              >
                                {v === "si" ? "Sí" : v === "no" ? "No" : "Malo"}
                              </button>
                            ))}
                            {botonNA}
                          </div>
                        )}

                        {item.tipo === "ok_no" && (
                          <div className="grid grid-cols-3 gap-1.5">
                            {["ok", "no"].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => handleRespuesta(item.id, v)}
                                className={`py-2.5 rounded-lg text-base font-extrabold border transition-all uppercase ${
                                  activeVal === v
                                    ? v === "ok"
                                      ? "bg-green-600 border-green-600 text-white"
                                      : "bg-red-600 border-red-600 text-white"
                                    : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                            {botonNA}
                          </div>
                        )}

                        {item.tipo === "chulo_x" && (
                          <div className="grid grid-cols-3 gap-1.5">
                            {[
                              { key: "chulo", label: <Check size={16} className="mx-auto font-black" /> },
                              { key: "x", label: <XIcon size={16} className="mx-auto font-black" /> },
                            ].map((v) => (
                              <button
                                key={v.key}
                                type="button"
                                onClick={() => handleRespuesta(item.id, v.key)}
                                className={`py-2.5 rounded-lg border transition-all flex items-center justify-center ${
                                  activeVal === v.key
                                    ? v.key === "chulo"
                                      ? "bg-green-600 border-green-600 text-white"
                                      : "bg-red-600 border-red-600 text-white"
                                    : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                                }`}
                              >
                                {v.label}
                              </button>
                            ))}
                            {botonNA}
                          </div>
                        )}

                        {item.tipo === "si_no" && (
                          <div className="grid grid-cols-3 gap-1.5">
                            {["si", "no"].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => handleRespuesta(item.id, v)}
                                className={`py-2.5 rounded-lg text-base font-extrabold border transition-all uppercase ${getSiNoButtonClass(v, item.critico, activeVal === v)}`}
                              >
                                {v === "si" ? "Sí" : "No"}
                              </button>
                            ))}
                            {botonNA}
                          </div>
                        )}

                        {item.tipo === "text" && (
                          <input
                            type="text"
                            value={resp?.observacion || ""}
                            onChange={(e) => handleObservacionItem(item.id, e.target.value)}
                            placeholder="Escribe la respuesta..."
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 transition-all"
                          />
                        )}

                        {/* Campo de notas individuales para respuestas no de texto */}
                        {item.tipo !== "text" && (
                          <textarea
                            placeholder="Observación opcional..."
                            value={resp?.observacion || ""}
                            rows={1}
                            onChange={(e) => handleObservacionItem(item.id, e.target.value)}
                            onInput={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              target.style.height = "auto";
                              target.style.height = target.scrollHeight + "px";
                            }}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 transition-all resize-none overflow-hidden"
                          />
                        )}

                        {enFalla && piezasItem.length > 0 && (
                          <SelectorPiezasFalla
                            piezas={piezasItem}
                            marcadas={guiada.fallas[item.id] ?? {}}
                            onCambio={(m) => guiada.cambiarFallas(item.id, m)}
                            pendiente={faltaPieza}
                            grande
                          />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Observaciones generales del equipo */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-xs space-y-2">
              <label className="text-sm font-extrabold text-slate-700 uppercase tracking-wider block">Notas del Equipo:</label>
              <textarea
                value={observacionEquipo}
                onChange={(e) => setObservacionEquipo(e.target.value)}
                placeholder="Comentarios adicionales acerca de este equipo..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 text-[16px] md:text-xs min-h-[60px]"
              />
            </div>

            {/* Botones de Control de Equipo */}
            <div className="flex justify-between gap-4 pt-2">
              <button
                type="button"
                disabled={equipoActualIdx === 0}
                onClick={() => {
                  setResumen(null);
                  setEquipoActualIdx((idx) => Math.max(0, idx - 1));
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl text-sm font-extrabold hover:bg-slate-50 transition-colors disabled:opacity-40"
              >
                <ChevronLeft size={16} />
                <span>Atrás</span>
              </button>

              <button
                type="button"
                onClick={guardarInspeccionEquipo}
                disabled={guardando}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-bold shadow-xs transition-colors"
              >
                <span>{guardando ? "Guardando..." : equipoActualIdx === equipos.length - 1 ? "Terminar" : "Siguiente Equipo"}</span>
                <ChevronRight size={16} />
              </button>
            </div>
            </>)}
          </div>
        )}

        {/* PASO 3: CIERRE DE LA JORNADA */}
        {!cargando && paso === "cierre" && (
          <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs space-y-4">
            <div className="w-12 h-12 bg-brand-50 rounded-full flex items-center justify-center mx-auto text-brand-600 border border-brand-100">
              <CheckCircle size={24} />
            </div>

            <div className="space-y-1 text-center">
              <h3 className="text-xl font-extrabold text-slate-900">Recorrido Terminado</h3>
              <p className="text-base text-slate-500 leading-relaxed">
                Ingresa comentarios generales de la jornada para finalizar el registro.
              </p>
            </div>

            <div className="space-y-3">
              <textarea
                value={observacionGeneral}
                onChange={(e) => setObservacionGeneral(e.target.value)}
                placeholder="Observaciones o notas generales de la jornada..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-[16px] md:text-xs min-h-[80px]"
              />

              <button
                onClick={finalizarJornada}
                disabled={guardando}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-xs transition-all text-sm disabled:opacity-70"
              >
                <span>{guardando ? "Guardando..." : "Finalizar Jornada"}</span>
              </button>
              <IndicadorGuardado estado={autoguardado} />
              {barraAcciones}
            </div>
          </div>
        )}

        {/* PASO 4: RESUMEN / COMPLETADO */}
        {!cargando && paso === "resumen" && (
          <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs space-y-4 text-center">
            <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center mx-auto text-green-600 border border-green-100 shadow-xs">
              <CheckCircle size={28} />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-slate-900">¡Jornada Completada!</h3>
              <p className="text-base text-slate-500 leading-relaxed">
                El recorrido en {jornada?.ubicacion.nombre} se guardó correctamente.
              </p>
            </div>

            <button
              onClick={reiniciarFlujo}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-xs transition-all text-sm"
            >
              <RotateCcw size={16} />
              <span>Nuevo Recorrido</span>
            </button>
          </div>
        )}

        {/* Buscador de Equipos (Modal Móvil) */}
        {mostrarBuscador && (
          <div className="fixed inset-0 z-50 flex flex-col justify-end">
            {/* Fondo oscuro */}
            <div 
              className="absolute inset-0 bg-black/40 backdrop-blur-xs" 
              onClick={() => setMostrarBuscador(false)} 
            />
            {/* Panel Desplizable */}
            <div className="relative w-full max-h-[80vh] bg-white rounded-t-2xl shadow-2xl flex flex-col z-10 overflow-hidden animate-in slide-in-from-bottom duration-250">
              {/* Header de Búsqueda */}
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <span className="text-sm font-extrabold text-slate-800">
                  Seleccionar Equipo ({equipos.length})
                </span>
                <button
                  onClick={() => setMostrarBuscador(false)}
                  className="p-1 text-slate-450 hover:bg-slate-100 hover:text-slate-600 rounded-full transition-all"
                >
                  <XIcon size={18} />
                </button>
              </div>

              {/* Input de Búsqueda */}
              <div className="p-3 border-b border-slate-100">
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={terminoBusqueda}
                    onChange={(e) => setTerminoBusqueda(e.target.value)}
                    placeholder="Buscar por código o modelo..."
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[16px] md:text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold"
                  />
                  {terminoBusqueda && (
                    <button
                      onClick={() => setTerminoBusqueda("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-slate-200 rounded-full text-slate-400"
                    >
                      <XIcon size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Lista de Equipos */}
              <div className="flex-1 overflow-y-auto p-3 space-y-1.5 min-h-[200px]">
                {equipos
                  .filter((c) => {
                    const term = terminoBusqueda.toLowerCase().trim();
                    if (!term) return true;
                    return (
                      c.codigo.toLowerCase().includes(term) ||
                      c.modelo.nombre.toLowerCase().includes(term)
                    );
                  })
                  .map((c) => {
                    // Índice en la lista completa (la filtrada no coincide)
                    const i = equipos.indexOf(c);
                    const isInspected = estadoEquipos[c.id] === "completa";
                    const isActive = i === equipoActualIdx;
                    return (
                      <button
                        key={c.id}
                        onClick={() => {
                          setResumen(null);
                          setEquipoActualIdx(i);
                          setMostrarBuscador(false);
                        }}
                        className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                          isActive
                            ? "bg-brand-50 border-brand-200 text-brand-800 font-extrabold"
                            : "bg-white hover:bg-slate-50 border-slate-100 text-slate-700"
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-sm font-bold block">{c.codigo}</span>
                          <span className="text-xs text-slate-400 font-semibold uppercase">{c.modelo.nombre}</span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isInspected && (
                            <span className="px-2 py-0.5 bg-green-50 text-green-700 font-bold border border-green-200 rounded-lg text-[11px] flex items-center gap-0.5">
                              <Check size={8} />
                              Respondido
                            </span>
                          )}
                          {estadoEquipos[c.id] === "borrador" && (
                            <span className="px-2 py-0.5 bg-amber-50 text-amber-700 font-semibold border border-amber-200 rounded-lg text-[11px]">
                              A medias
                            </span>
                          )}
                          {!estadoEquipos[c.id] && (
                            <span className="px-2 py-0.5 bg-slate-50 text-slate-400 font-semibold border border-slate-100 rounded-lg text-[11px]">
                              Pendiente
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
      </main>

      {dialogo === "pausar" && jornada && (
        <DialogoConfirmar
          titulo="Pausar y salir"
          mensaje={
            <>
              <p>
                Se guarda lo respondido hasta ahora (respuestas, piezas en falla y fotos) y la jornada queda{" "}
                <strong>pausada</strong>.
              </p>
              <p>
                Podrás retomarla desde Inspección
                {equipos[equipoActualIdx] && paso === "inspeccionando" ? <> en el equipo {equipos[equipoActualIdx].codigo}</> : null}.
              </p>
            </>
          }
          confirmar="Pausar y salir"
          onConfirmar={() => void pausarYSalir()}
          onCerrar={() => setDialogo(null)}
          ocupado={accionEnCurso}
          error={errorDialogo}
        />
      )}
      {dialogo === "cancelar" && jornada && (
        <DialogoCancelarJornada
          descripcion={
            <>
              Jornada #{jornada.id} en {jornada.ubicacion.nombre}
              {jornada.usuarioId !== authId && <> (de {jornada.usuario.user})</>}.
            </>
          }
          onConfirmar={(m) => void cancelarEstaJornada(m)}
          onCerrar={() => setDialogo(null)}
          ocupado={accionEnCurso}
          error={errorDialogo}
        />
      )}
    </div>
  );
}
