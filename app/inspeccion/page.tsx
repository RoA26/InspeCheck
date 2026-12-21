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
  Search,
  PauseCircle,
  Ban,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import PanelPlanoInspeccion from "@/app/components/despiece/PanelPlanoInspeccion";
import SelectorPiezasFalla from "@/app/components/despiece/SelectorPiezasFalla";
import ResumenEquipo, { type FallaResumen } from "@/app/components/despiece/ResumenEquipo";
import { useInspeccionGuiada } from "@/app/components/despiece/useInspeccionGuiada";
import { desplazarBajo, desplazarSuave, useMedia } from "@/app/components/despiece/useMedia";
import type { EstadoPieza } from "@/lib/despiece";
import { VALOR_NA } from "@/lib/respuestas";
import { borradorPendiente, descartarJornada, registrarBorrador, resultadoServidor, sincronizar, type Borrador } from "@/lib/borradores";
import { useAutoguardado, useCambiosEquipo } from "@/app/components/jornada/useAutoguardado";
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

export default function InspeccionPage() {
  const authId = useAuthStore((state) => state.id);
  const authRole = useAuthStore((state) => state.role);
  const router = useRouter();
  const topRef = useRef<HTMLDivElement>(null);

  // Funciones auxiliares para determinar los colores de los botones activos
  const getButtonClass = (v: string, itemCritico: boolean, isSelected: boolean) => {
    if (!isSelected) return "bg-white border-gray-200 text-gray-500 hover:bg-gray-50";
    if (itemCritico) {
      if (v === "si" || v === "malo") return "bg-red-600 border-red-600 text-white";
      if (v === "no") return "bg-green-600 border-green-600 text-white";
    } else {
      if (v === "si") return "bg-green-600 border-green-600 text-white";
      if (v === "no") return "bg-gray-700 border-gray-700 text-white";
      if (v === "malo") return "bg-red-600 border-red-600 text-white";
    }
    return "bg-gray-400 border-gray-400 text-white";
  };

  const getSiNoButtonClass = (v: string, itemCritico: boolean, isSelected: boolean) => {
    if (!isSelected) return "bg-white border-gray-200 text-gray-500 hover:bg-gray-50";
    if (itemCritico) {
      if (v === "si") return "bg-red-600 border-red-600 text-white";
      if (v === "no") return "bg-green-600 border-green-600 text-white";
    } else {
      if (v === "si") return "bg-green-600 border-green-600 text-white";
      if (v === "no") return "bg-gray-700 border-gray-700 text-white";
    }
    return "bg-gray-400 border-gray-400 text-white";
  };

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

  // Buscador de Equipos (PC)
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
  const panelRef = useRef<HTMLDivElement>(null);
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
  const escritorio = useMedia("(min-width: 1024px)");
  const guiada = useInspeccionGuiada({
    equipo: equipos[equipoActualIdx],
    checklist,
    respuestas,
    fallasGuardadas,
    onIrA: (itemId) =>
      escritorio ? desplazarSuave(filaRefs.current[itemId]) : desplazarBajo(filaRefs.current[itemId], panelRef.current),
  });


  // Efecto para autoajustar la altura de todos los textareas dinámicamente y evitar barras de scroll
  useEffect(() => {
    const ajustarTextareas = () => {
      const textareas = document.querySelectorAll("textarea");
      textareas.forEach((ta) => {
        ta.style.height = "auto";
        ta.style.height = `${ta.scrollHeight}px`;
      });
    };
    const timer = setTimeout(ajustarTextareas, 40);
    return () => clearTimeout(timer);
  }, [equipoActualIdx, paso, respuestas, observacionEquipo, observacionGeneral]);

  // Desplazar la ventana al inicio de la página al cambiar de equipo (siguiente/atrás)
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

        // Enlace directo a una jornada (?jornada=ID): se continúa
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
    }
  }, [authId]);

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
        setAviso("Sin conexión: este equipo quedó guardado en el dispositivo y se enviará al volver la señal.");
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
        topRef.current?.scrollIntoView({ behavior: "smooth" });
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
      router.push("/");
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

  if (cargando && paso === "inicio") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] text-gray-400">
        <ClipboardList size={40} className="animate-pulse text-brand-500 mb-2" />
        <p className="text-xs font-semibold">Cargando...</p>
      </div>
    );
  }

  const abrirDialogo = (d: "pausar" | "cancelar") => {
    setErrorDialogo("");
    setDialogo(d);
  };

  const barraAcciones = (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => abrirDialogo("pausar")}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
      >
        <PauseCircle size={14} />
        Pausar y salir
      </button>
      <button
        type="button"
        onClick={() => abrirDialogo("cancelar")}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50"
      >
        <Ban size={14} />
        Cancelar
      </button>
    </div>
  );

  return (
    <div
      ref={topRef}
      className={`w-full space-y-4 mx-auto px-2 md:px-4 text-gray-900 ${
        paso === "inspeccionando" && guiada.despiece ? "max-w-[1440px]" : "max-w-6xl"
      }`}
    >
      {mensajeError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {mensajeError}
        </div>
      )}
      {aviso && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {aviso}
        </div>
      )}

      {/*ELECCIONAR UBICACIÓN / INICIO */}
      {paso === "inicio" && (
        <div className="max-w-md mx-auto mt-6 space-y-5">
        <JornadasAbiertas
          miId={authId}
          esAdmin={authRole === "admin"}
          onContinuar={continuarDesdeLista}
          onCargadas={(l) => setTengoEnProgreso(l.some((j) => j.usuarioId === authId && j.estado === "en_progreso"))}
        />
        <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm space-y-4 text-center">
          <div className="w-12 h-12 bg-brand-50 rounded-full flex items-center justify-center mx-auto text-brand-600 border border-brand-100">
            <MapPin size={24} />
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-bold">Iniciar Recorrido</h3>
            <p className="text-xs text-gray-400">
              Selecciona la ubicación de trabajo para cargar los equipos y el checklist.
            </p>
          </div>

          <div className="space-y-3">
            <select
              value={ubicacionSeleccionada}
              onChange={(e) => setUbicacionSeleccionada(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm font-semibold text-gray-700"
            >
              {ubicaciones.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>

            <button
              onClick={iniciarJornada}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-md transition-all text-xs"
            >
              <Play size={16} />
              <span>Comenzar</span>
            </button>
            {tengoEnProgreso && (
              <p className="text-[11px] text-gray-400">Tu jornada en progreso quedará pausada y podrás retomarla.</p>
            )}
          </div>
        </div>
        </div>
      )}

      {/* PASO 2: INSPECCIONANDO EQUIPO POR EQUIPO */}
      {paso === "inspeccionando" && equipos.length > 0 && (
        <div className="space-y-4">
          
          {/* Header de Progreso */}
          <div className="bg-white px-4 py-2.5 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm flex-wrap min-w-0">
              <span className="px-2 py-0.5 bg-brand-50 text-brand-700 font-bold rounded-md border border-brand-100 text-[20px]">
                Jornada #{jornada?.id}
              </span>
              <span className="font-bold text-gray-800">{jornada?.ubicacion.nombre}</span>
              {jornada && jornada.usuarioId !== authId && (
                <span className="text-xs text-gray-500">de {jornada.usuario.user}</span>
              )}
              <IndicadorGuardado estado={autoguardado} />
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-[15px] text-gray-400 block font-medium">Progreso</span>
                <span className="text-xs font-bold text-gray-800">
                  Equipo {equipoActualIdx + 1} de {equipos.length}
                </span>
              </div>
              <div className="w-24 bg-gray-100 h-2 rounded-full overflow-hidden shrink-0">
                <div
                  className="bg-brand-600 h-full rounded-full transition-all duration-300"
                  style={{ width: `${((equipoActualIdx + 1) / equipos.length) * 100}%` }}
                />
              </div>
              {barraAcciones}
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-4 items-start ${
              guiada.despiece ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : "lg:grid-cols-4"
            }`}
          >
            {/* Con plano: ficha compacta + plano (columna fija en escritorio, arriba y plegable en tablet) */}
            {guiada.despiece && (
              <div ref={panelRef} className={escritorio ? "sticky top-4 h-[calc(100dvh-12rem)] min-h-[480px]" : "sticky top-0 z-20 -mx-2 px-2 pt-1 bg-gray-50/95 backdrop-blur"}>
                <PanelPlanoInspeccion
                  despiece={guiada.despiece}
                  estados={resumen ? resumen.estados : guiada.estados}
                  resaltadas={resumen ? [] : guiada.resaltadas}
                  enfoque={resumen ? null : guiada.enfoque}
                  onMarcadorClick={resumen ? undefined : guiada.alTocarMarcador}
                  modo={escritorio ? "lateral" : "superior"}
                  className={escritorio ? "h-full" : ""}
                  encabezado={
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">Inspeccionando</span>
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <h3 className="text-xl font-black text-brand-600 tracking-tight">{equipos[equipoActualIdx].codigo}</h3>
                          <span className="text-sm font-semibold text-gray-700">{equipos[equipoActualIdx].modelo.nombre}</span>
                          {equipos[equipoActualIdx].serie && (
                            <span className="text-xs text-gray-500">Serie {equipos[equipoActualIdx].serie}</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setTerminoBusqueda("");
                          setMostrarBuscador(true);
                        }}
                        className="p-1.5 hover:bg-gray-100 border border-gray-200 text-gray-400 hover:text-brand-600 rounded-lg transition-colors shrink-0"
                        title="Buscar equipo"
                      >
                        <Search size={18} />
                      </button>
                    </div>
                  }
                />
              </div>
            )}

             {/* Ficha Lateral del Equipo */}
            {!guiada.despiece && (
            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm space-y-3 lg:col-span-1">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[15px] font-bold text-gray-400 uppercase tracking-wider block">Inspeccionando</span>
                  <h3 className="text-xl font-black text-brand-600 tracking-tight mt-0.5">
                    {equipos[equipoActualIdx].codigo}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTerminoBusqueda("");
                    setMostrarBuscador(true);
                  }}
                  className="p-1.5 hover:bg-gray-100 border border-gray-250 text-gray-400 hover:text-brand-600 rounded-lg transition-colors flex items-center justify-center shrink-0"
                  title="Buscar equipo"
                >
                  <Search size={18} />
                </button>
              </div>

              <div className="space-y-1.5 border-t border-gray-50 pt-2.5">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400 font-medium text-[15px]">Modelo:</span>
                  <span className="font-bold text-gray-800 text-[15px]">{equipos[equipoActualIdx].modelo.nombre}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400 font-medium text-[15px]">Serie:</span>
                  <span className="font-medium text-gray-700 truncate max-w-[120px] text-[15px]">
                    {equipos[equipoActualIdx].serie || "---"}
                  </span>
                </div>
              </div>

              {equipos[equipoActualIdx].descripcion && (
                <div className="border-t border-gray-50 pt-2 text-[11px] text-gray-500 leading-normal">
                  <p className="line-clamp-4" title={equipos[equipoActualIdx].descripcion!}>
                    {equipos[equipoActualIdx].descripcion}
                  </p>
                </div>
              )}
            </div>
            )}

            {/* Resumen coloreado del equipo recién guardado */}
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

            {/* Checklist de 1 Columna, Altura Ajustada (Fila única y limpia) */}
            {!resumen && (
            <div className={`bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden p-4 md:p-5 space-y-4 ${guiada.despiece ? "" : "lg:col-span-3"}`}>
              
              {checklist.length === 0 ? (
                <p className="text-xs text-gray-400 italic text-center py-4">
                  Sin ítems en el checklist para esta ubicación.
                </p>
              ) : (
                <div className="space-y-2">
                  {checklist.map((item, index) => {
                    const resp = respuestas[item.id];
                    const activeVal = resp?.estado || "";
                    const piezasItem = guiada.piezasDeItem(item.id);
                    const actual = Boolean(guiada.despiece) && guiada.itemActual === item.id;
                    const faltaPieza = guiada.faltan.includes(item.id);
                    const enFalla = guiada.clasificacion[item.id] === "falla";

                    return (
                      <div
                        key={item.id}
                        data-item={item.id}
                        ref={(el) => {
                          filaRefs.current[item.id] = el;
                        }}
                        onClick={() => guiada.elegirItem(item.id)}
                        className={`rounded-xl border transition-colors scroll-mt-24 ${
                          faltaPieza
                            ? "border-red-300 ring-2 ring-red-100"
                            : actual
                              ? "border-brand-300 bg-brand-50/40 ring-2 ring-brand-100"
                              : "border-gray-100 hover:bg-gray-50/50"
                        }`}
                      >
                      <div className="flex flex-col md:flex-row md:items-center justify-between p-2 px-3 gap-3">
                        {/* Pregunta */}
                        <div className="min-w-0 flex items-start gap-2 flex-1 pr-4">
                          <span className="text-xs font-bold text-brand-600 bg-brand-50 w-6 h-6 rounded-md flex items-center justify-center border border-brand-100 shrink-0 mt-0.5">
                            {index + 1}
                          </span>
                          <div>
                            <span className="font-bold text-gray-800 text-base">
                              {item.nombre}
                              {item.obligatorio && <span className="text-red-500 ml-1 text-sm align-super font-black">*</span>}
                            </span>
                            {item.descripcion && (
                              <p className="text-sm text-gray-400 font-medium mt-0.5">{item.descripcion}</p>
                            )}
                            {guiada.despiece && piezasItem.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1 mt-1">
                                {piezasItem.map((p) => {
                                  const est = guiada.estados.get(p.id) ?? "pendiente";
                                  return (
                                    <span
                                      key={p.id}
                                      title={p.nombre}
                                      className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                                        est === "falla"
                                          ? "bg-red-600 text-white"
                                          : est === "ok"
                                            ? "bg-green-600 text-white"
                                            : est === "na"
                                              ? "bg-graphite-400 text-white"
                                              : est === "porDefinir"
                                                ? "bg-white text-red-700 outline-1 outline-dashed outline-red-600"
                                                : "bg-gray-100 text-gray-600"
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

                        {/* Respuestas y Observaciones */}
                        <div className="flex items-center gap-3 shrink-0 self-end md:self-center w-full md:w-auto">
                          
                          {/* Controles según el Tipo */}
                          {(item.tipo === "si_no_malo" || item.tipo === "boolean") && (
                            <div className="flex gap-1.5 shrink-0">
                              {["si", "no", "malo"].map((v) => (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() => handleRespuesta(item.id, v)}
                                  className={`px-3 py-1.5 rounded-lg text-[15px] font-bold border transition-all uppercase ${getButtonClass(v, item.critico, activeVal === v)}`}
                                >
                                  {v === "si" ? "Sí" : v === "no" ? "No" : "Malo"}
                                </button>
                              ))}
                            </div>
                          )}

                          {item.tipo === "ok_no" && (
                            <div className="flex gap-1.5 shrink-0">
                              {["ok", "no"].map((v) => (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() => handleRespuesta(item.id, v)}
                                  className={`px-3 py-1.5 rounded-lg text-[15px] font-bold border transition-all uppercase ${
                                    activeVal === v
                                      ? v === "ok"
                                        ? "bg-green-600 border-green-600 text-white"
                                        : "bg-red-600 border-red-600 text-white"
                                      : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                                  }`}
                                >
                                  {v}
                                </button>
                              ))}
                            </div>
                          )}

                          {item.tipo === "chulo_x" && (
                            <div className="flex gap-1.5 shrink-0">
                              {[
                                { key: "chulo", label: <Check size={12} /> },
                                { key: "x", label: <XIcon size={12} /> },
                              ].map((v) => (
                                <button
                                  key={v.key}
                                  type="button"
                                  onClick={() => handleRespuesta(item.id, v.key)}
                                  className={`p-1.5 rounded-lg border transition-all flex items-center justify-center w-8 h-8 ${
                                    activeVal === v.key
                                      ? v.key === "chulo"
                                        ? "bg-green-600 border-green-600 text-white"
                                        : "bg-red-600 border-red-600 text-white"
                                      : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                                  }`}
                                >
                                  {v.label}
                                </button>
                              ))}
                            </div>
                          )}

                          {item.tipo === "si_no" && (
                            <div className="flex gap-1.5 shrink-0">
                              {["si", "no"].map((v) => (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() => handleRespuesta(item.id, v)}
                                  className={`px-3 py-1.5 rounded-lg text-[15px] font-bold border transition-all uppercase ${getSiNoButtonClass(v, item.critico, activeVal === v)}`}
                                >
                                  {v === "si" ? "Sí" : "No"}
                                </button>
                              ))}
                            </div>
                          )}

                          {item.tipo === "text" && (
                            <input
                              type="text"
                              value={resp?.observacion || ""}
                              onChange={(e) => handleObservacionItem(item.id, e.target.value)}
                              placeholder="Respuesta..."
                              className="w-full md:w-56 px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[11px] focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 transition-all"
                            />
                          )}

                          {/* No aplica: pinta sus piezas de gris y no cuenta como falla */}
                          {item.tipo !== "text" && (
                            <button
                              type="button"
                              onClick={() => handleRespuesta(item.id, VALOR_NA)}
                              title="No aplica"
                              className={`px-2.5 py-1.5 rounded-lg text-[13px] font-bold border transition-all shrink-0 ${
                                activeVal === VALOR_NA
                                  ? "bg-graphite-400 border-graphite-400 text-white"
                                  : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                              }`}
                            >
                              N/A
                            </button>
                          )}

                          {/* Campo de notas individuales para respuestas no de texto */}
                          {item.tipo !== "text" && (
                            <textarea
                              placeholder="Obs. opcional..."
                              value={resp?.observacion || ""}
                              onChange={(e) => handleObservacionItem(item.id, e.target.value)}
                              className="w-44 px-2 py-1 bg-gray-50/50 border border-gray-200 rounded-lg text-[15px] focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 transition-all resize-none min-h-[32px] overflow-hidden leading-tight"
                              rows={1}
                            />
                          )}
                        </div>
                      </div>
                      {enFalla && piezasItem.length > 0 && (
                        <div className="px-3 pb-2.5">
                          <SelectorPiezasFalla
                            piezas={piezasItem}
                            marcadas={guiada.fallas[item.id] ?? {}}
                            onCambio={(m) => guiada.cambiarFallas(item.id, m)}
                            pendiente={faltaPieza}
                          />
                        </div>
                      )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Notas del Equipo */}
              <div className="border-t border-gray-100 pt-3 flex flex-col md:flex-row gap-2 md:items-center">
                <span className="text-[15px] font-bold text-gray-400 uppercase tracking-wider shrink-0">Observaciones del Equipo:</span>
                <textarea
                  value={observacionEquipo}
                  onChange={(e) => setObservacionEquipo(e.target.value)}
                  placeholder="Comentarios adicionales acerca del equipo..."
                  className="flex-1 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500 text-sm resize-none min-h-[40px] overflow-hidden"
                  rows={1}
                />
              </div>

              {/* Botones de Control */}
              <div className="border-t border-gray-100 pt-3.5 flex justify-between gap-4">
                <button
                  type="button"
                  disabled={equipoActualIdx === 0}
                  onClick={() => {
                    setResumen(null);
                    setEquipoActualIdx((idx) => Math.max(0, idx - 1));
                  }}
                  className="flex items-center gap-1 px-3.5 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-semibold hover:bg-gray-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={14} />
                  <span>Atrás</span>
                </button>

                <button
                  type="button"
                  onClick={guardarInspeccionEquipo}
                  disabled={guardando}
                  className="flex items-center gap-1 px-4 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-bold shadow-md transition-colors"
                >
                  <span>{guardando ? "Guardando..." : equipoActualIdx === equipos.length - 1 ? "Terminar" : "Siguiente"}</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
            )}
          </div>
        </div>
      )}

      {/* PASO 3: CIERRE DE LA JORNADA  */}
      {paso === "cierre" && (
        <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm space-y-4 max-w-md mx-auto mt-6">
          <div className="w-12 h-12 bg-brand-50 rounded-full flex items-center justify-center mx-auto text-brand-600 border border-brand-100">
            <CheckCircle size={24} />
          </div>

          <div className="space-y-1 text-center">
            <h3 className="text-lg font-bold">Recorrido Terminado</h3>
            <p className="text-xs text-gray-400">
              Ingresa comentarios generales de la jornada para finalizar el registro.
            </p>
          </div>

          <div className="space-y-3">
            <textarea
              value={observacionGeneral}
              onChange={(e) => setObservacionGeneral(e.target.value)}
              placeholder="Notas generales de la jornada..."
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-xs min-h-[80px]"
            />

            <button
              onClick={finalizarJornada}
              disabled={guardando}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-md transition-all text-xs disabled:opacity-70"
            >
              <span>{guardando ? "Guardando..." : "Finalizar Jornada"}</span>
            </button>
            <div className="flex items-center justify-between gap-2 pt-1">
              <IndicadorGuardado estado={autoguardado} />
              {barraAcciones}
            </div>
          </div>
        </div>
      )}

      {/*  PASO 4: RESUMEN / COMPLETADO  */}
      {paso === "resumen" && (
        <div className="bg-white rounded-xl border border-gray-100 p-6 shadow-sm space-y-4 text-center max-w-sm mx-auto mt-6">
          <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center mx-auto text-green-600 border border-green-100 shadow-sm">
            <CheckCircle size={32} />
          </div>

          <div className="space-y-1">
            <h3 className="text-xl font-bold">¡Jornada Registrada!</h3>
            <p className="text-xs text-gray-400">
              El recorrido en <strong className="font-semibold text-graphite-700">{jornada?.ubicacion.nombre}</strong> se guardó correctamente.
            </p>
          </div>

          <button
            onClick={reiniciarFlujo}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-md transition-all text-xs"
          >
            <RotateCcw size={16} />
            <span>Nuevo Recorrido</span>
          </button>
        </div>
      )}

      {/* Buscador de Equipos (Modal PC) */}
      {mostrarBuscador && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Fondo oscuro */}
          <div 
            className="absolute inset-0 bg-black/50" 
            onClick={() => setMostrarBuscador(false)} 
          />
          {/* Modal Central */}
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl flex flex-col z-10 overflow-hidden animate-in fade-in zoom-in duration-200">
            {/* Header de Búsqueda */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <h3 className="text-base font-extrabold text-gray-900">
                Seleccionar Equipo ({equipos.length})
              </h3>
              <button
                onClick={() => setMostrarBuscador(false)}
                className="p-1.5 text-gray-400 hover:bg-gray-150 hover:text-gray-600 rounded-full transition-all"
              >
                <XIcon size={20} />
              </button>
            </div>

            {/* Input de Búsqueda */}
            <div className="p-4 border-b border-gray-100">
              <div className="relative">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={terminoBusqueda}
                  onChange={(e) => setTerminoBusqueda(e.target.value)}
                  placeholder="Buscar por código o modelo..."
                  className="w-full pl-10 pr-8 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold"
                />
                {terminoBusqueda && (
                  <button
                    onClick={() => setTerminoBusqueda("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-gray-200 rounded-full text-slate-400"
                  >
                    <XIcon size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Lista de Equipos */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2 max-h-[350px]">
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
                      className={`w-full flex items-center justify-between p-3.5 rounded-xl border text-left transition-all ${
                        isActive
                          ? "bg-brand-50 border-brand-200 text-brand-800 font-extrabold"
                          : "bg-white hover:bg-gray-50 border-gray-100 text-gray-700"
                      }`}
                    >
                      <div>
                        <span className="text-sm font-bold block">{c.codigo}</span>
                        <span className="text-xs text-gray-400 font-semibold uppercase">{c.modelo.nombre}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isInspected && (
                          <span className="px-2 py-0.5 bg-green-50 text-green-700 font-bold border border-green-200 rounded-lg text-xs flex items-center gap-0.5">
                            <Check size={10} />
                            Respondido
                          </span>
                        )}
                        {estadoEquipos[c.id] === "borrador" && (
                          <span className="px-2 py-0.5 bg-amber-50 text-amber-700 font-semibold border border-amber-200 rounded-lg text-xs">
                            A medias
                          </span>
                        )}
                        {!estadoEquipos[c.id] && (
                          <span className="px-2 py-0.5 bg-gray-50 text-gray-400 font-semibold border border-gray-100 rounded-lg text-xs">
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
