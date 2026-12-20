'use client';

import React, { useState, useRef, useMemo } from 'react';
import Image from 'next/image';
import { 
  Search, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  Crosshair, 
  Check, 
  Copy, 
  Layers, 
  Sparkles,
  Info,
  Sliders,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Camera
} from 'lucide-react';
import { DIAGRAMAS_DESPIECE, PIEZAS_DESTROYER, PiezaDespiece, VistaDespiece } from '@/lib/despiece-data';

interface DespieceProps {
  clave?: string;
  imageSrc?: string;
  imagenes?: string[];
  vistas?: VistaDespiece[];
  initialPiezas?: PiezaDespiece[];
  titulo?: string;
  subtitulo?: string;
}

export default function DespieceInteractivo({
  clave = 'destroyer',
  imageSrc = '/diagramas/destroyerDespiece.png',
  imagenes,
  vistas,
  initialPiezas = PIEZAS_DESTROYER,
  titulo = 'Diagrama de Despiece - Modelo Destroyer',
  subtitulo = 'Explosión de componentes e identificación de piezas'
}: DespieceProps) {
  // Manejo de Múltiples Vistas / Ángulos de Imagen
  const listaImagenes = useMemo(() => {
    if (vistas && vistas.length > 0) return vistas.map((v) => v.imagen);
    if (imagenes && imagenes.length > 0) return imagenes;
    return [imageSrc];
  }, [vistas, imagenes, imageSrc]);

  const [vistaIndex, setVistaIndex] = useState(0);
  const imagenActual = listaImagenes[vistaIndex] || imageSrc;

  const [piezas, setPiezas] = useState<PiezaDespiece[]>(initialPiezas);

  React.useEffect(() => {
    setPiezas(initialPiezas);
  }, [initialPiezas]);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [mostrarIndices, setMostrarIndices] = useState(false);
  const [mostrarEtiquetasManijas, setMostrarEtiquetasManijas] = useState(true);
  
  // Controles de Zoom & Pan
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const imageContainerRef = useRef<HTMLDivElement>(null);

  // Modo Calibrador (para ajustar coordenadas fácilmente)
  const [modoCalibrador, setModoCalibrador] = useState(false);
  const [calibrarItemId, setCalibrarItemId] = useState<number>(1);
  const [copiado, setCopiado] = useState(false);

  const activeId = hoveredId ?? selectedId;

  // Piezas siempre ordenadas numéricamente (1..26)
  const piezasOrdenadas = useMemo(() => {
    return [...piezas].sort((a, b) => a.id - b.id);
  }, [piezas]);

  // Filtrado y ordenamiento numérico de piezas (1..26)
  const piezasFiltradas = useMemo(() => {
    const term = busqueda.toLowerCase().trim();
    if (!term) return piezasOrdenadas;
    return piezasOrdenadas.filter(
      (p) =>
        p.id.toString().includes(term) ||
        p.descripcion.toLowerCase().includes(term) ||
        p.noParte.toLowerCase().includes(term)
    );
  }, [piezasOrdenadas, busqueda]);

  const piezaActivaInfo = useMemo(() => {
    if (!activeId) return null;
    return piezas.find((p) => p.id === activeId) || null;
  }, [piezas, activeId]);

  // Manejadores de Zoom
  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.3, 3.5));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.3, 0.8));
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  type DragTarget = { type: 'center' } | { type: 'vertex'; index: number } | null;
  const [draggingTarget, setDraggingTarget] = useState<DragTarget>(null);

  // Manejadores de Arrastre (Pan, Centro y Vértices)
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1 && !modoCalibrador) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const [subZonaIndex, setSubZonaIndex] = useState<number>(0);

  const handleMouseMove = (e: React.MouseEvent) => {
    // Si se está arrastrando el centro o una esquina de la geozona en modo calibrador
    if (draggingTarget && modoCalibrador && imageContainerRef.current) {
      const rect = imageContainerRef.current.getBoundingClientRect();
      const x = parseFloat(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)).toFixed(1));
      const y = parseFloat(Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)).toFixed(1));

      setPiezas((prev) => {
        const updated = prev.map((p) => {
          if (p.id !== calibrarItemId) return p;

          if (draggingTarget.type === 'center') {
            return { ...p, x, y };
          } else {
            // Múltiples zonas o zona única
            const currentPolygons: [number, number][][] =
              p.polygons && p.polygons.length > 0
                ? p.polygons.map((poly) => [...poly] as [number, number][])
                : [
                    p.polygon && p.polygon.length >= 4
                      ? ([...p.polygon] as [number, number][])
                      : [
                          [Math.max(0, p.x - 7), Math.max(0, p.y - 2.2)],
                          [Math.min(100, p.x + 7), Math.max(0, p.y - 2.2)],
                          [Math.min(100, p.x + 7), Math.min(100, p.y + 2.2)],
                          [Math.max(0, p.x - 7), Math.min(100, p.y + 2.2)],
                        ],
                  ];

            const idxTarget = subZonaIndex < currentPolygons.length ? subZonaIndex : 0;
            const targetPoly = [...currentPolygons[idxTarget]] as [number, number][];
            targetPoly[draggingTarget.index] = [x, y];
            currentPolygons[idxTarget] = targetPoly;

            return { ...p, polygon: currentPolygons[0], polygons: currentPolygons };
          }
        });

        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch (err) {
          console.error(err);
        }
        return updated;
      });
      return;
    }

    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDraggingTarget(null);
  };

  const [tipoCalibracion, setTipoCalibracion] = useState<'centro' | 'zona'>('centro');
  const [puntosTempZona, setPuntosTempZona] = useState<[number, number][]>([]);
  const [guardandoEnNube, setGuardandoEnNube] = useState(false);
  const [guardadoNubeOk, setGuardadoNubeOk] = useState(false);

  const STORAGE_KEY = `equipos_despiece_${clave}_v${vistaIndex}`;
  // Clave usada antes del cambio de cañones a equipos: se sigue leyendo como respaldo local
  const LEGACY_STORAGE_KEY = `canones_despiece_${clave}_v${vistaIndex}`;

  // Cargar coordenadas guardadas en la NUBE (PostgreSQL) o fallback local
  React.useEffect(() => {
    let cancelado = false;

    async function cargarCoordenadasNube() {
      try {
        const res = await fetch(`/api/equipos/despiece?clave=${clave}&vistaIndex=${vistaIndex}`);
        const data = await res.json();
        if (!cancelado && data.success && Array.isArray(data.piezas) && data.piezas.length > 0) {
          setPiezas(data.piezas);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data.piezas));
          } catch (e) {
            console.error(e);
          }
          return;
        }
      } catch (e) {
        console.error('Error al cargar coordenadas de la nube, usando fallback local', e);
      }

      if (cancelado) return;

      // Fallback a localStorage local si no se pudo conectar
      try {
        const saved = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setPiezas(parsed);
            return;
          }
        }
      } catch (e) {
        console.error(e);
      }

      if (vistas && vistas[vistaIndex] && vistas[vistaIndex].piezas && vistas[vistaIndex].piezas.length > 0) {
        setPiezas(vistas[vistaIndex].piezas!);
        return;
      }

      if (vistaIndex === 0) {
        setPiezas(initialPiezas);
      } else {
        const piezasLimpias = initialPiezas.map((p) => {
          const { polygon, polygons, ...rest } = p;
          return rest;
        });
        setPiezas(piezasLimpias);
      }
    }

    cargarCoordenadasNube();

    return () => {
      cancelado = true;
    };
  }, [STORAGE_KEY, LEGACY_STORAGE_KEY, clave, vistaIndex, vistas, initialPiezas]);

  // Click en el diagrama para calibración
  const handleDiagramClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!modoCalibrador || !imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    const x = parseFloat((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
    const y = parseFloat((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));

    if (tipoCalibracion === 'centro') {
      setPiezas((prev) => {
        const updated = prev.map((p) =>
          p.id === calibrarItemId ? { ...p, x, y } : p
        );
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        } catch (err) {
          console.error('Error al guardar en localStorage', err);
        }
        return updated;
      });

      // Avanzar al siguiente item automáticamente
      const nextItem = piezas.find((p) => p.id === calibrarItemId + 1);
      if (nextItem) {
        setCalibrarItemId(nextItem.id);
      }
    } else {
      // Modo Zona de 4 Puntos
      const nuevosPuntos = [...puntosTempZona, [x, y] as [number, number]];
      if (nuevosPuntos.length < 4) {
        setPuntosTempZona(nuevosPuntos);
      } else {
        // Se completaron los 4 puntos de la zona
        setPiezas((prev) => {
          const updated = prev.map((p) =>
            p.id === calibrarItemId ? { ...p, polygon: nuevosPuntos } : p
          );
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          } catch (err) {
            console.error('Error al guardar en localStorage', err);
          }
          return updated;
        });
        setPuntosTempZona([]);
        const nextItem = piezas.find((p) => p.id === calibrarItemId + 1);
        if (nextItem) {
          setCalibrarItemId(nextItem.id);
        }
      }
    }
  };

  // Restablecer a los valores originales por defecto
  const handleRestablecerOriginales = () => {
    if (confirm('¿Desea restablecer todas las posiciones a los valores por defecto del sistema?')) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {
        console.error(e);
      }
      setPiezas(initialPiezas);
    }
  };

  // Agregar una nueva sub-zona para piezas compuestas (ej. otro tornillo)
  const handleAgregarSubZona = () => {
    setPiezas((prev) => {
      const updated = prev.map((p) => {
        if (p.id !== calibrarItemId) return p;
        const currentPolygons: [number, number][][] =
          p.polygons && p.polygons.length > 0
            ? [...p.polygons]
            : [
                p.polygon && p.polygon.length >= 4
                  ? p.polygon
                  : [
                      [Math.max(0, p.x - 7), Math.max(0, p.y - 2.2)],
                      [Math.min(100, p.x + 7), Math.max(0, p.y - 2.2)],
                      [Math.min(100, p.x + 7), Math.min(100, p.y + 2.2)],
                      [Math.max(0, p.x - 7), Math.min(100, p.y + 2.2)],
                    ],
              ];

        const offset = currentPolygons.length * 3;
        const nuevaZona: [number, number][] = [
          [Math.max(0, p.x - 7 + offset), Math.max(0, p.y - 2.2 + offset)],
          [Math.min(100, p.x + 7 + offset), Math.max(0, p.y - 2.2 + offset)],
          [Math.min(100, p.x + 7 + offset), Math.min(100, p.y + 2.2 + offset)],
          [Math.max(0, p.x - 7 + offset), Math.min(100, p.y + 2.2 + offset)],
        ];

        const nuevosPoligonos = [...currentPolygons, nuevaZona];
        setSubZonaIndex(nuevosPoligonos.length - 1);

        return { ...p, polygon: nuevosPoligonos[0], polygons: nuevosPoligonos };
      });

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch (err) {
        console.error(err);
      }
      return updated;
    });
  };

  // Guardar coordenadas de forma persistente en la NUBE (PostgreSQL) para todos los usuarios
  const handleGuardarCambiosEnNube = async () => {
    try {
      setGuardandoEnNube(true);
      const res = await fetch('/api/equipos/despiece', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clave,
          vistaIndex,
          piezas: piezasOrdenadas,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setGuardadoNubeOk(true);
        setTimeout(() => setGuardadoNubeOk(false), 3500);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(piezasOrdenadas));
        } catch (e) {
          console.error(e);
        }
        setModoCalibrador(false);
      } else {
        alert('Error al guardar en la nube: ' + data.error);
      }
    } catch (err) {
      console.error('Error al guardar en la nube', err);
      alert('Error de conexión al guardar en la nube');
    } finally {
      setGuardandoEnNube(false);
    }
  };

  // Restablecer coordenadas de fábrica borrando ajustes personalizados de la Nube y de localStorage
  const handleRestablecerFabrica = async () => {
    if (!confirm('¿Desea restablecer las posiciones de esta vista a los valores oficiales de fábrica de lib?')) {
      return;
    }

    try {
      await fetch(`/api/equipos/despiece?clave=${clave}&vistaIndex=${vistaIndex}`, {
        method: 'DELETE',
      });

      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {
        console.error(e);
      }

      if (vistas && vistas[vistaIndex] && vistas[vistaIndex].piezas && vistas[vistaIndex].piezas.length > 0) {
        setPiezas(vistas[vistaIndex].piezas!);
      } else if (vistaIndex === 0) {
        setPiezas(initialPiezas);
      } else {
        const piezasLimpias = initialPiezas.map((p) => {
          const { polygon, polygons, ...rest } = p;
          return rest;
        });
        setPiezas(piezasLimpias);
      }

      alert('🔄 Coordenadas restablecidas a los valores por defecto de fábrica de lib.');
    } catch (err) {
      console.error('Error al restablecer', err);
    }
  };

  // Copiar configuración al portapapeles
  const handleCopiarConfig = () => {
    navigator.clipboard.writeText(JSON.stringify(piezasOrdenadas, null, 2));
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  return (
    <div className="w-full bg-white text-slate-800 rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Mensaje flotante de guardado en la nube exitoso */}
      {guardadoNubeOk && (
        <div className="bg-emerald-600 text-white text-xs font-bold px-4 py-2 text-center animate-fade-in flex items-center justify-center gap-2 shadow-md">
          <Check size={16} />
          <span>¡Coordenadas guardadas exitosamente!</span>
        </div>
      )}

      {/* Header Principal con diseño del sistema */}
      <div className="p-4 sm:p-5 bg-slate-50/80 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-brand-50 text-brand-600 rounded-lg border border-brand-100">
              <Layers className="w-5 h-5" />
            </span>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-800">{titulo}</h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitulo}</p>
        </div>

        {/* Botones de acción rápida en Header */}
        <div className="flex flex-wrap items-center gap-2.5 self-end md:self-center">
          {/* Selector desplegable de Modelo de Equipo */}
          <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-xs">
            <span className="text-xs font-semibold text-slate-500">Modelo:</span>
            <select
              value={clave}
              onChange={(e) => {
                const newModelo = e.target.value;
                const url = new URL(window.location.href);
                url.searchParams.set('modelo', newModelo);
                window.location.href = url.toString();
              }}
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
            >
              {Object.values(DIAGRAMAS_DESPIECE).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => {
              if (modoCalibrador) {
                handleGuardarCambiosEnNube();
              } else {
                setModoCalibrador(true);
              }
            }}
            disabled={guardandoEnNube}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              modoCalibrador
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-500/20'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
            }`}
            title={modoCalibrador ? "Guardar coordenadas en la Nube para todos los usuarios" : "Ajustar posiciones visuales"}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>
              {guardandoEnNube
                ? 'Guardando...'
                : modoCalibrador
                ? 'Guardar Cambios'
                : 'Ajustar Posiciones'}
            </span>
          </button>
        </div>
      </div>

      {/* Banner de Modo Calibrador (Solo visible si está activo) */}
      {modoCalibrador && (
        <div className="bg-amber-50 border-b border-amber-200 p-3 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-amber-600 animate-spin" style={{ animationDuration: '6s' }} />
            <span>
              {tipoCalibracion === 'centro' ? (
                <>
                  Haz clic en la imagen donde se ubica el <strong>centro (número) del Item #{calibrarItemId}</strong> (
                  {piezas.find((p) => p.id === calibrarItemId)?.descripcion})
                </>
              ) : (
                <>
                  Haz clic en la <strong>esquina #{puntosTempZona.length + 1} de 4</strong> para delimitar la zona del <strong>Item #{calibrarItemId}</strong> (
                  {piezas.find((p) => p.id === calibrarItemId)?.descripcion})
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-amber-100/90 p-0.5 rounded-lg border border-amber-300">
              <button
                type="button"
                onClick={() => {
                  setTipoCalibracion('centro');
                  setPuntosTempZona([]);
                }}
                className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer transition ${
                  tipoCalibracion === 'centro' ? 'bg-amber-600 text-white shadow-xs' : 'text-amber-800 hover:bg-amber-200/60'
                }`}
              >
                Punto (Número)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTipoCalibracion('zona');
                  setPuntosTempZona([]);
                }}
                className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer transition ${
                  tipoCalibracion === 'zona' ? 'bg-amber-600 text-white shadow-xs' : 'text-amber-800 hover:bg-amber-200/60'
                }`}
              >
                Zona (4 Esquinas)
              </button>
            </div>

            {tipoCalibracion === 'zona' && (
              <button
                type="button"
                onClick={handleAgregarSubZona}
                className="px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 transition shadow-xs cursor-pointer"
                title="Añadir otra zona de 4 esquinas a esta misma pieza (ej. otro tornillo)"
              >
                <span>+ Añadir Otra Zona</span>
              </button>
            )}

            <select
              value={calibrarItemId}
              onChange={(e) => {
                setCalibrarItemId(Number(e.target.value));
                setPuntosTempZona([]);
              }}
              className="bg-white text-slate-800 text-xs font-medium rounded-lg border border-amber-300 px-2 py-1 focus:outline-none"
            >
              {piezasOrdenadas.map((p) => (
                <option key={p.id} value={p.id}>
                  Item #{p.id} - {p.descripcion}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRestablecerFabrica}
              className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-lg border border-amber-300 flex items-center gap-1 transition text-xs cursor-pointer shadow-xs"
              title="Restablecer coordenadas a los valores por defecto oficiales de fábrica de lib"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restablecer a Fábrica</span>
            </button>

            <button
              onClick={handleCopiarConfig}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg flex items-center gap-1 transition shadow-xs cursor-pointer"
            >
              {copiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiado ? '¡Copiado!' : 'Copiar Coordenadas'}
            </button>
          </div>
        </div>
      )}

      {/* Grid Principal: Diagrama + Tabla */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        
        {/* Columna Izquierda: Visor del Diagrama */}
        <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col items-center justify-start bg-slate-50/60 relative">
          
          {/* Barra de herramientas flotante de Zoom */}
          <div className="w-full flex items-center justify-between mb-3 z-20">
            <div className="flex items-center gap-1 bg-white/90 backdrop-blur border border-slate-200 rounded-xl p-1 shadow-xs">
              <button
                onClick={handleZoomIn}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-700 transition cursor-pointer"
                title="Acercar (+)"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={handleZoomOut}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-700 transition cursor-pointer"
                title="Alejar (-)"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={handleResetZoom}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-700 transition cursor-pointer"
                title="Restablecer Zoom"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <div className="h-4 w-px bg-slate-200 mx-0.5" />
              <button
                onClick={() => setMostrarIndices(!mostrarIndices)}
                className={`px-2 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer ${
                  mostrarIndices
                    ? 'bg-brand-50 text-brand-600 font-bold border border-brand-200'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
                title={mostrarIndices ? "Ocultar números en la imagen" : "Mostrar números en la imagen"}
              >
                {mostrarIndices ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span className="text-[11px]">{mostrarIndices ? 'Índices ON' : 'Índices OFF'}</span>
              </button>
              <span className="text-[11px] text-slate-500 px-1 font-mono font-semibold">
                {Math.round(zoom * 100)}%
              </span>
            </div>

            {/* Badge de Pieza Activa actual */}
            {piezaActivaInfo && (
              <div className="animate-fade-in flex items-center gap-2 bg-brand-50 border border-brand-200 text-brand-800 px-3 py-1 rounded-full text-xs font-semibold shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-brand-600 animate-pulse" />
                <span>
                  #{piezaActivaInfo.id}: {piezaActivaInfo.descripcion}
                </span>
              </div>
            )}
          </div>

          {/* Contenedor del Diagrama con Escala Matemática y Drag */}
          <div
            className={`relative w-full max-w-lg aspect-[1/2.2] bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex items-center justify-center cursor-${
              modoCalibrador ? 'crosshair' : zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default'
            }`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            <div
              ref={imageContainerRef}
              onClick={handleDiagramClick}
              style={{
                transform: `scale(${zoom}) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`,
                transition: isDragging ? 'none' : 'transform 0.15s ease-out',
                transformOrigin: 'center center',
              }}
              className="relative w-full h-full select-none"
            >
              {/* Imagen del Diagrama Optimizado */}
              <Image
                src={imagenActual}
                alt="Diagrama de despiece"
                fill
                className="object-contain pointer-events-none p-2"
                priority
              />

              {/* Capa SVG para Polígonos de 4 Lados (Soporta múltiples zonas por pieza) */}
              <svg
                className="absolute inset-0 w-full h-full z-10 pointer-events-none"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                {piezas.flatMap((pieza) => {
                  const isActive = activeId === pieza.id;
                  const isMatchingSearch =
                    busqueda.trim() !== '' &&
                    (pieza.descripcion.toLowerCase().includes(busqueda.toLowerCase()) ||
                      pieza.noParte.toLowerCase().includes(busqueda.toLowerCase()) ||
                      pieza.id.toString() === busqueda.trim());

                  const listaZonas: [number, number][][] =
                    pieza.polygons && pieza.polygons.length > 0
                      ? pieza.polygons
                      : [
                          pieza.polygon && pieza.polygon.length >= 3
                            ? pieza.polygon
                            : [
                                [Math.max(0, pieza.x - 7), Math.max(0, pieza.y - 2.2)],
                                [Math.min(100, pieza.x + 7), Math.max(0, pieza.y - 2.2)],
                                [Math.min(100, pieza.x + 7), Math.min(100, pieza.y + 2.2)],
                                [Math.max(0, pieza.x - 7), Math.min(100, pieza.y + 2.2)],
                              ],
                        ];

                  return listaZonas.map((poly, subIdx) => {
                    const pointsStr = poly.map(([px, py]) => `${px},${py}`).join(' ');

                    return (
                      <polygon
                        key={`poly-${pieza.id}-${subIdx}`}
                        points={pointsStr}
                        onMouseEnter={() => !modoCalibrador && setHoveredId(pieza.id)}
                        onMouseLeave={() => !modoCalibrador && setHoveredId(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!modoCalibrador) {
                            setSelectedId(selectedId === pieza.id ? null : pieza.id);
                          } else {
                            setCalibrarItemId(pieza.id);
                            setSubZonaIndex(subIdx);
                          }
                        }}
                        className={`pointer-events-auto transition-all duration-150 cursor-pointer ${
                          isActive
                            ? 'fill-rose-500/35 stroke-rose-500/40 stroke-[0.2]'
                            : isMatchingSearch
                            ? 'fill-amber-400/30 stroke-amber-400/40 stroke-[0.2]'
                            : 'fill-transparent hover:fill-rose-400/25 stroke-transparent'
                        }`}
                      />
                    );
                  });
                })}
              </svg>

              {/* Manijas de Arrastre de las 4 Esquinas (Draggable Handles de la Geozona) */}
              {modoCalibrador && (
                (() => {
                  const pCalib = piezas.find((p) => p.id === calibrarItemId);
                  if (!pCalib) return null;
                  const listaZonas: [number, number][][] =
                    pCalib.polygons && pCalib.polygons.length > 0
                      ? pCalib.polygons
                      : [
                          pCalib.polygon && pCalib.polygon.length >= 4
                            ? pCalib.polygon
                            : [
                                [Math.max(0, pCalib.x - 7), Math.max(0, pCalib.y - 2.2)],
                                [Math.min(100, pCalib.x + 7), Math.max(0, pCalib.y - 2.2)],
                                [Math.min(100, pCalib.x + 7), Math.min(100, pCalib.y + 2.2)],
                                [Math.max(0, pCalib.x - 7), Math.min(100, pCalib.y + 2.2)],
                              ],
                        ];

                  const idxTarget = subZonaIndex < listaZonas.length ? subZonaIndex : 0;
                  const poly = listaZonas[idxTarget];

                  return poly.map(([vx, vy], idx) => (
                    <div
                      key={`handle-${idx}`}
                      style={{ left: `${vx}%`, top: `${vy}%` }}
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setDraggingTarget({ type: 'vertex', index: idx });
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-crosshair z-40 group"
                      title={`Arrastrar Esquina #${idx + 1}`}
                    >
                      <div className="relative w-3.5 h-3.5 flex items-center justify-center pointer-events-none">
                        <span className={`absolute w-full h-[1.5px] shadow-xs transition-colors ${
                          draggingTarget?.type === 'vertex' && draggingTarget.index === idx
                            ? 'bg-rose-600'
                            : 'bg-rose-500/80 group-hover:bg-rose-600'
                        }`} />
                        <span className={`absolute h-full w-[1.5px] shadow-xs transition-colors ${
                          draggingTarget?.type === 'vertex' && draggingTarget.index === idx
                            ? 'bg-rose-600'
                            : 'bg-rose-500/80 group-hover:bg-rose-600'
                        }`} />
                      </div>
                    </div>
                  ));
                })()
              )}

              {/* Hotspots interactivos vectoriales */}
              {piezas.map((pieza) => {
                const isActive = activeId === pieza.id;
                const isMatchingSearch =
                  busqueda.trim() !== '' &&
                  (pieza.descripcion.toLowerCase().includes(busqueda.toLowerCase()) ||
                    pieza.noParte.toLowerCase().includes(busqueda.toLowerCase()) ||
                    pieza.id.toString() === busqueda.trim());

                // No mostrar el número sobre la imagen en hover si están desactivados
                const isVisible = modoCalibrador
                  ? tipoCalibracion === 'centro'
                  : mostrarIndices || isMatchingSearch;
                if (!isVisible) return null;

                return (
                  <button
                    key={pieza.id}
                    type="button"
                    style={{
                      left: `${pieza.x}%`,
                      top: `${pieza.y}%`,
                    }}
                    onMouseDown={(e) => {
                      if (modoCalibrador) {
                        e.stopPropagation();
                        setCalibrarItemId(pieza.id);
                        setDraggingTarget({ type: 'center' });
                      }
                    }}
                    onMouseEnter={() => !modoCalibrador && setHoveredId(pieza.id)}
                    onMouseLeave={() => !modoCalibrador && setHoveredId(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!modoCalibrador) {
                        setSelectedId(selectedId === pieza.id ? null : pieza.id);
                      } else {
                        setCalibrarItemId(pieza.id);
                      }
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full font-bold transition-all duration-200 flex items-center justify-center ${
                      modoCalibrador ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                    } ${
                      isActive
                        ? 'w-7 h-7 sm:w-8 sm:h-8 bg-brand-600 text-white shadow-lg shadow-brand-500/40 ring-4 ring-brand-200 scale-125 z-30'
                        : isMatchingSearch
                        ? 'w-6 h-6 sm:w-7 sm:h-7 bg-amber-500 text-white ring-2 ring-amber-300 scale-110 z-20 animate-bounce'
                        : 'w-5 h-5 sm:w-6 sm:h-6 bg-slate-800/85 hover:bg-brand-600 text-white border border-white/80 hover:scale-110 z-10 shadow-xs'
                    }`}
                    title={`#${pieza.id} - ${pieza.descripcion}`}
                  >
                    <span className="text-[10px] sm:text-xs leading-none font-bold">
                      {pieza.id}
                    </span>

                    {/* Efecto de Onda al estar activo */}
                    {isActive && (
                      <span className="absolute inset-0 rounded-full bg-brand-500 animate-ping opacity-30 pointer-events-none" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Barra de Navegación entre Múltiples Vistas / Ángulos de Imagen */}
          {listaImagenes.length > 1 && (
            <div className="w-full max-w-lg mt-3 flex items-center justify-between bg-white border border-slate-200 rounded-xl p-2 shadow-xs z-20">
              <button
                type="button"
                onClick={() => setVistaIndex((prev) => (prev > 0 ? prev - 1 : listaImagenes.length - 1))}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs flex items-center gap-1 transition cursor-pointer"
              >
                <ChevronLeft size={14} />
                <span>Anterior</span>
              </button>

              <div className="flex items-center gap-2">
                <Camera size={14} className="text-brand-600" />
                <span className="text-xs font-bold text-slate-700">
                  {vistas && vistas[vistaIndex] ? vistas[vistaIndex].nombre : `Vista ${vistaIndex + 1} de ${listaImagenes.length}`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setVistaIndex((prev) => (prev < listaImagenes.length - 1 ? prev + 1 : 0))}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs flex items-center gap-1 transition cursor-pointer"
              >
                <span>Siguiente</span>
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          <p className="text-[11px] text-slate-500 mt-2 text-center">
            Pasa el ratón o toca cualquier número para identificar la pieza. Usa los controles para hacer zoom.
          </p>
        </div>

        {/* Columna Derecha: Buscador y Ficha Técnica de Piezas */}
        <div className="lg:col-span-5 flex flex-col h-full bg-white">
          
          {/* Barra de Búsqueda */}
          <div className="p-4 border-b border-slate-200 bg-slate-50/50">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por nombre, # o código de parte..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 transition font-medium"
              />
              {busqueda && (
                <button
                  onClick={() => setBusqueda('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-semibold"
                >
                  Limpiar
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 mt-2.5 px-1 font-medium">
              <span>{piezasFiltradas.length} de {piezas.length} componentes</span>
              {activeId && (
                <span className="text-brand-600 font-bold">Seleccionado: #{activeId}</span>
              )}
            </div>
          </div>

          {/* Tarjeta de Ficha de Pieza Seleccionada (Destacado) */}
          {piezaActivaInfo && (
            <div className="m-4 p-4 rounded-xl bg-brand-50/80 border border-brand-200/80 shadow-xs animate-fade-in">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-brand-600 text-white font-black text-sm flex items-center justify-center shadow-xs">
                    {piezaActivaInfo.id}
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 leading-tight">
                      {piezaActivaInfo.descripcion}
                    </h4>
                    <p className="text-xs text-brand-700 font-mono font-bold mt-0.5">
                      No. Parte: {piezaActivaInfo.noParte}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Lista Scrolleable de Piezas */}
          <div className="flex-1 overflow-y-auto max-h-[480px] lg:max-h-[600px] divide-y divide-slate-100">
            {piezasFiltradas.map((pieza) => {
              const isSelected = activeId === pieza.id;
              return (
                <div
                  key={pieza.id}
                  onMouseEnter={() => setHoveredId(pieza.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => setSelectedId(selectedId === pieza.id ? null : pieza.id)}
                  className={`p-3 sm:px-4 flex items-center justify-between cursor-pointer transition-all duration-150 ${
                    isSelected
                      ? 'bg-brand-50/90 border-l-4 border-brand-600 text-brand-900 pl-3'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <span
                      className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        isSelected
                          ? 'bg-brand-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {pieza.id}
                    </span>
                    <div className="truncate">
                      <p className={`text-xs sm:text-sm truncate font-medium ${isSelected ? 'text-brand-900 font-bold' : ''}`}>
                        {pieza.descripcion}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono">
                        {pieza.noParte}
                      </p>
                    </div>
                  </div>

                  <span className={`text-[10px] px-2 py-0.5 rounded font-mono shrink-0 font-semibold ${
                    isSelected ? 'bg-brand-100 text-brand-700 border border-brand-200' : 'text-slate-400 bg-slate-50'
                  }`}>
                    Item #{pieza.id}
                  </span>
                </div>
              );
            })}

            {piezasFiltradas.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-sm font-medium">
                No se encontraron piezas con &quot;{busqueda}&quot;.
              </div>
            )}
          </div>

          {/* Footer Informativo */}
          <div className="p-3 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium">
              <Info className="w-3.5 h-3.5 text-brand-600" />
              Consulta e identificación de piezas
            </span>
            <span className="text-slate-400 font-medium">Modelo {DIAGRAMAS_DESPIECE[clave]?.nombre ?? clave}</span>
          </div>

        </div>
      </div>
    </div>
  );
}
