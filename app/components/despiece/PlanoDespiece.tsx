"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import {
  KeepScale,
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from "react-zoom-pan-pinch";
import { Maximize2, Minus, Plus, ImageOff } from "lucide-react";
import type { EstadoPieza, PiezaDespiece, PlanoDespiece as Plano } from "@/lib/despiece";
import { etiquetaPieza, recuadroPiezas } from "@/lib/despiece";

export type PlanoDespieceHandle = {
  // Coordenadas (en %) de un punto de la pantalla dentro de la imagen
  puntoEnPlano: (clientX: number, clientY: number) => { x: number; y: number } | null;
  ajustar: () => void;
};

type Props = {
  plano: Plano;
  piezas: Map<number, PiezaDespiece>;
  estados?: Map<number, EstadoPieza>;
  // Piezas del ítem actual: se resaltan
  resaltadas?: number[];
  // Piezas hacia las que se hace zoom (null o vacío: plano completo)
  enfoque?: number[] | null;
  // Globo elegido en el editor
  marcadorActivo?: number | null;
  onMarcadorClick?: (piezaId: number, indice: number) => void;
  // Editor: arrastrar globos y hacer clic en el plano
  onMarcadorArrastrado?: (indice: number, x: number, y: number) => void;
  onPlanoClick?: (x: number, y: number) => void;
  cursorPlano?: string;
  // Sin zoom (vista estática para reportes e impresión)
  estatico?: boolean;
  className?: string;
  ref?: Ref<PlanoDespieceHandle>;
};

const ESTILO_ESTADO: Record<EstadoPieza, string> = {
  pendiente: "bg-graphite-800/90 text-white ring-1 ring-white/80",
  ok: "bg-green-600 text-white ring-1 ring-white",
  falla: "bg-red-600 text-white ring-2 ring-white shadow-md shadow-red-900/40",
  na: "bg-graphite-400 text-white ring-1 ring-white/80",
  porDefinir: "bg-white text-red-700 outline-2 outline-dashed outline-offset-1 outline-red-600",
};

const ESTILO_NEUTRO = "bg-white/90 text-graphite-700 ring-1 ring-graphite-400";

const ETIQUETA_ESTADO: Record<EstadoPieza, string> = {
  pendiente: "pendiente",
  ok: "OK",
  falla: "con falla",
  na: "no aplica",
  porDefinir: "falla por definir",
};

function movimientoReducido() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Plano de despiece con globos numerados. Zoom con rueda, pellizco y doble
 * toque; el contenido escala a lo que quepa y los globos mantienen su tamaño.
 */
// KeepScale solo funciona dentro de TransformWrapper; sin zoom no hace falta
function Escala({ estatico, children }: { estatico: boolean; children: ReactNode }) {
  return estatico ? <>{children}</> : <KeepScale>{children}</KeepScale>;
}

export default function PlanoDespiece({
  plano,
  piezas,
  estados,
  resaltadas = [],
  enfoque,
  marcadorActivo,
  onMarcadorClick,
  onMarcadorArrastrado,
  onPlanoClick,
  cursorPlano,
  estatico = false,
  className = "",
  ref,
}: Props) {
  const marcoRef = useRef<HTMLDivElement>(null);
  const contenidoRef = useRef<HTMLDivElement>(null);
  const focoRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ReactZoomPanPinchRef>(null);
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null);
  const [errorImagen, setErrorImagen] = useState(false);
  const [arrastre, setArrastre] = useState<{ indice: number; x: number; y: number } | null>(null);
  const arrastroRef = useRef(false);

  // Tamaño del contenido: la imagen completa dentro del marco (escala 1 = cabe entera)
  useLayoutEffect(() => {
    const marco = marcoRef.current;
    if (!marco) return;
    const medir = () => {
      const { width, height } = marco.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      const proporcion = plano.ancho / plano.alto;
      const w = Math.min(width, height * proporcion);
      setTam({ w: Math.floor(w), h: Math.floor(w / proporcion) });
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(marco);
    return () => obs.disconnect();
  }, [plano.ancho, plano.alto]);

  const puntoEnPlano = useCallback((clientX: number, clientY: number) => {
    const caja = contenidoRef.current?.getBoundingClientRect();
    if (!caja || caja.width === 0) return null;
    const x = ((clientX - caja.left) / caja.width) * 100;
    const y = ((clientY - caja.top) / caja.height) * 100;
    if (x < 0 || x > 100 || y < 0 || y > 100) return null;
    return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
  }, []);

  const ajustar = useCallback(() => {
    zoomRef.current?.resetTransform(movimientoReducido() ? 0 : 350, "easeOut");
  }, []);

  useImperativeHandle(ref, () => ({ puntoEnPlano, ajustar }), [puntoEnPlano, ajustar]);

  // Zoom suave hacia las piezas en foco (o vuelta al plano completo)
  const claveEnfoque = (enfoque ?? []).join(",");
  const recuadro = enfoque && enfoque.length > 0 ? recuadroPiezas(plano, enfoque) : null;
  useEffect(() => {
    const zoom = zoomRef.current;
    if (!zoom || !tam || estatico) return;
    const tiempo = movimientoReducido() ? 0 : 450;
    const t = window.setTimeout(() => {
      if (recuadro && focoRef.current) {
        zoom.zoomToElement(focoRef.current, { maxScale: 3.2, minScale: 1, animationTime: tiempo, animationType: "easeOut" });
      } else {
        zoom.resetTransform(tiempo, "easeOut");
      }
    }, 30);
    return () => window.clearTimeout(t);
    // El recuadro se deriva de claveEnfoque y de los globos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveEnfoque, plano.id, tam?.w, tam?.h, estatico]);

  // Recuadro de enfoque con margen, y un tamaño mínimo para no acercar de más
  const foco = recuadro
    ? (() => {
        const margen = 7;
        const min = 22;
        let { x1, y1, x2, y2 } = recuadro;
        x1 -= margen; x2 += margen; y1 -= margen; y2 += margen;
        if (x2 - x1 < min) { const c = (x1 + x2) / 2; x1 = c - min / 2; x2 = c + min / 2; }
        if (y2 - y1 < min) { const c = (y1 + y2) / 2; y1 = c - min / 2; y2 = c + min / 2; }
        return { left: x1, top: y1, width: x2 - x1, height: y2 - y1 };
      })()
    : null;

  // Arrastre de globos (editor): eventos de puntero sobre el globo
  const editable = Boolean(onMarcadorArrastrado);
  const iniciarArrastre = (e: React.PointerEvent, indice: number) => {
    if (!editable) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    arrastroRef.current = false;
    const m = plano.marcadores[indice];
    setArrastre({ indice, x: m.x, y: m.y });
  };
  const moverArrastre = (e: React.PointerEvent) => {
    if (!arrastre) return;
    e.stopPropagation();
    const p = puntoEnPlano(e.clientX, e.clientY);
    if (!p) return;
    arrastroRef.current = true;
    setArrastre({ ...arrastre, ...p });
  };
  const terminarArrastre = (e: React.PointerEvent) => {
    if (!arrastre) return;
    e.stopPropagation();
    if (arrastroRef.current) onMarcadorArrastrado?.(arrastre.indice, arrastre.x, arrastre.y);
    setArrastre(null);
  };

  const clicPlano = (e: React.MouseEvent) => {
    if (!onPlanoClick) return;
    const p = puntoEnPlano(e.clientX, e.clientY);
    if (p) onPlanoClick(p.x, p.y);
  };

  const contenido = tam && (
    <div
      ref={contenidoRef}
      className="relative select-none"
      style={{ width: tam.w, height: tam.h, cursor: cursorPlano }}
      onClick={clicPlano}
    >
      {errorImagen ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-center text-xs text-gray-500 p-4">
          <ImageOff size={28} className="text-gray-400" />
          <span>No se encontró la imagen del plano en el servidor.</span>
          <span>Súbela de nuevo desde la configuración del modelo.</span>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={plano.url}
          alt={`Plano de despiece: ${plano.nombre}`}
          draggable={false}
          onError={() => setErrorImagen(true)}
          className="absolute inset-0 h-full w-full object-contain pointer-events-none"
        />
      )}

      {foco && (
        <div
          ref={focoRef}
          aria-hidden
          className="absolute pointer-events-none"
          style={{ left: `${foco.left}%`, top: `${foco.top}%`, width: `${foco.width}%`, height: `${foco.height}%` }}
        />
      )}

      {plano.marcadores.map((m, indice) => {
        const pieza = piezas.get(m.piezaId);
        if (!pieza) return null;
        // Con estados, una pieza que ningún ítem revisa queda neutra
        const estado: EstadoPieza | null = estados ? estados.get(m.piezaId) ?? null : "pendiente";
        const resaltada = resaltadas.includes(m.piezaId);
        const activo = marcadorActivo === indice;
        const pos = arrastre?.indice === indice ? arrastre : m;
        const numero = pieza.itemNumero ?? "•";
        return (
          <button
            key={m.id ?? `n${indice}`}
            type="button"
            data-pieza={m.piezaId}
            title={`${etiquetaPieza(pieza)} — ${pieza.codigoParte || "sin número de parte"}${estado ? ` (${ETIQUETA_ESTADO[estado]})` : ""}`}
            aria-label={`Pieza ${etiquetaPieza(pieza)}${estado ? `, ${ETIQUETA_ESTADO[estado]}` : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              if (arrastroRef.current) {
                arrastroRef.current = false;
                return;
              }
              onMarcadorClick?.(m.piezaId, indice);
            }}
            onPointerDown={(e) => iniciarArrastre(e, indice)}
            onPointerMove={moverArrastre}
            onPointerUp={terminarArrastre}
            onPointerCancel={terminarArrastre}
            className={`absolute -translate-x-1/2 -translate-y-1/2 ${resaltada || activo ? "z-20" : "z-10"} ${editable ? "cursor-grab active:cursor-grabbing touch-none" : onMarcadorClick ? "cursor-pointer" : "cursor-default"}`}
            style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
          >
            <Escala estatico={estatico}>
              <span className="relative flex items-center justify-center">
                {resaltada && (
                  <span className="absolute inline-flex h-7 w-7 sm:h-9 sm:w-9 rounded-full bg-brand-400/50 motion-safe:animate-ping" />
                )}
                <span
                  className={`relative flex h-5 min-w-5 sm:h-6 sm:min-w-6 items-center justify-center rounded-full px-1 text-[10px] sm:text-[11px] font-bold leading-none tabular-nums transition-[background-color,box-shadow,transform] duration-200 ${estado ? ESTILO_ESTADO[estado] : ESTILO_NEUTRO} ${resaltada ? "scale-125 ring-4 !ring-brand-400" : ""} ${activo ? "scale-125 ring-4 !ring-brand-500" : ""}`}
                >
                  {numero}
                </span>
              </span>
            </Escala>
          </button>
        );
      })}
    </div>
  );

  return (
    <div ref={marcoRef} className={`relative h-full w-full overflow-hidden ${className}`}>
      {tam &&
        (estatico ? (
          <div className="flex h-full w-full items-center justify-center">{contenido}</div>
        ) : (
          <TransformWrapper
            ref={zoomRef}
            minScale={1}
            maxScale={6}
            centerOnInit
            limitToBounds
            doubleClick={{ mode: "zoomIn", step: 0.8 }}
            wheel={{ step: 0.12 }}
            panning={{ disabled: Boolean(arrastre), excluded: editable ? ["touch-none"] : [] }}
          >
            <TransformComponent
              wrapperStyle={{ width: "100%", height: "100%" }}
              contentStyle={{ width: tam.w, height: tam.h }}
            >
              {contenido}
            </TransformComponent>
          </TransformWrapper>
        ))}

      {!estatico && tam && (
        <div className="absolute bottom-2 right-2 z-30 flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white/95 shadow-sm">
          <button type="button" onClick={() => zoomRef.current?.zoomIn(0.5)} className="p-1.5 text-graphite-700 hover:bg-brand-50 hover:text-brand-700" aria-label="Acercar">
            <Plus size={16} />
          </button>
          <button type="button" onClick={() => zoomRef.current?.zoomOut(0.5)} className="border-t border-gray-100 p-1.5 text-graphite-700 hover:bg-brand-50 hover:text-brand-700" aria-label="Alejar">
            <Minus size={16} />
          </button>
          <button type="button" onClick={ajustar} className="border-t border-gray-100 p-1.5 text-graphite-700 hover:bg-brand-50 hover:text-brand-700" aria-label="Ver plano completo">
            <Maximize2 size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
