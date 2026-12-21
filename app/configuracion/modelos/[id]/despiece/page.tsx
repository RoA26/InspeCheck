"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ImagePlus,
  Link2,
  MapPin,
  MousePointerClick,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import PlanoDespiece, { type PlanoDespieceHandle } from "@/app/components/despiece/PlanoDespiece";
import { CodigosEnLista, CodigosPieza, type CatalogoBreve } from "@/app/components/codigos/CodigosPieza";
import type { DespieceModelo, MarcadorPlano, PiezaDespiece, PlanoDespiece as Plano } from "@/lib/despiece";

/**
 * Editor del despiece de un modelo: planos (vistas), piezas con su número de
 * ítem y SKU, globos sobre el plano (clic para ubicar, arrastre para mover) y
 * los ítems del checklist que revisan cada pieza.
 */

type ItemChecklist = { id: number; nombre: string; activo: boolean };
type FormPieza = { id: number | null; itemNumero: string; nombre: string; codigoParte: string };

const FORM_VACIO: FormPieza = { id: null, itemNumero: "", nombre: "", codigoParte: "" };

export default function EditorDespiecePage({ params }: { params: Promise<{ id: string }> }) {
  const modeloId = Number(use(params).id);
  const planoRef = useRef<PlanoDespieceHandle>(null);

  const [datos, setDatos] = useState<DespieceModelo | null>(null);
  const [items, setItems] = useState<ItemChecklist[]>([]);
  const [catalogos, setCatalogos] = useState<CatalogoBreve[]>([]);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [version, setVersion] = useState(0);
  const [reinicio, setReinicio] = useState(0);

  const [planoIdx, setPlanoIdx] = useState(0);
  // Globos del plano en edición (se guardan con "Guardar globos")
  const [marcadores, setMarcadores] = useState<MarcadorPlano[]>([]);
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [piezaSel, setPiezaSel] = useState<number | null>(null);
  const [marcadorSel, setMarcadorSel] = useState<number | null>(null);
  const [agregarOtro, setAgregarOtro] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  const [formPieza, setFormPieza] = useState<FormPieza | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [renombrando, setRenombrando] = useState<string | null>(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const archivoNuevoRef = useRef<HTMLInputElement>(null);
  const archivoReemplazoRef = useRef<HTMLInputElement>(null);

  // Carga inicial y tras cada cambio en el servidor
  useEffect(() => {
    let vigente = true;
    Promise.all([
      fetch(`/api/modelos/${modeloId}/despiece`).then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(d?.message || "No se pudo cargar el despiece");
        return d as DespieceModelo;
      }),
      fetch("/api/checklist-items").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/catalogos-codigos").then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([d, its, cats]) => {
        if (!vigente) return;
        setDatos(d);
        setItems((its as ItemChecklist[]).filter((i) => i.activo !== false));
        setCatalogos(cats as CatalogoBreve[]);
      })
      .catch((e: Error) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [modeloId, version]);

  const planos = useMemo(() => datos?.planos ?? [], [datos]);
  const indiceValido = Math.min(planoIdx, Math.max(0, planos.length - 1));
  const planoBase: Plano | null = planos[indiceValido] ?? null;

  // Al cambiar de plano (o recargar), los globos editables vuelven a los guardados
  const firmaPlano = planoBase
    ? `${planoBase.id}:${planoBase.url}:${JSON.stringify(planoBase.marcadores)}:${reinicio}`
    : "";
  const [firmaCargada, setFirmaCargada] = useState("");
  if (firmaPlano !== firmaCargada) {
    setFirmaCargada(firmaPlano);
    setMarcadores(planoBase ? planoBase.marcadores.map((m) => ({ ...m })) : []);
    setSucio(false);
    setMarcadorSel(null);
  }

  const planoEditado: Plano | null = planoBase ? { ...planoBase, marcadores } : null;
  const piezasMap = useMemo(() => new Map((datos?.piezas ?? []).map((p) => [p.id, p])), [datos]);
  const globosPorPieza = useMemo(() => {
    const m = new Map<number, number>();
    for (const g of marcadores) m.set(g.piezaId, (m.get(g.piezaId) ?? 0) + 1);
    return m;
  }, [marcadores]);
  const itemsPorPieza = useMemo(() => {
    const m = new Map<number, number[]>();
    for (const [itemId, piezas] of Object.entries(datos?.itemPiezas ?? {})) {
      for (const p of piezas) m.set(p, [...(m.get(p) ?? []), Number(itemId)]);
    }
    return m;
  }, [datos]);

  const piezasFiltradas = (datos?.piezas ?? []).filter((p) => {
    const t = busqueda.trim().toLowerCase();
    if (!t) return true;
    return (
      p.nombre.toLowerCase().includes(t) ||
      p.codigoParte.toLowerCase().includes(t) ||
      (p.codigos ?? []).some((c) => c.codigo.toLowerCase().includes(t)) ||
      String(p.itemNumero ?? "") === t
    );
  });
  const sinUbicar = (datos?.piezas ?? []).filter((p) => p.activo && !globosPorPieza.has(p.id)).length;
  const pieza = piezaSel != null ? piezasMap.get(piezaSel) ?? null : null;

  const mensajeError = async (res: Response, porDefecto: string) =>
    ((await res.json().catch(() => null))?.message as string) || porDefecto;

  // ---------- Planos ----------
  const subirPlano = async (archivo: File, reemplazar: boolean) => {
    setError("");
    setSubiendo(true);
    const form = new FormData();
    form.append("archivo", archivo);
    if (!reemplazar) form.append("nombre", `Vista ${planos.length + 1}`);
    const res = reemplazar
      ? await fetch(`/api/despieces/${planoBase!.id}`, { method: "PUT", body: form })
      : await fetch(`/api/modelos/${modeloId}/despiece`, { method: "POST", body: form });
    setSubiendo(false);
    if (!res.ok) return setError(await mensajeError(res, "No se pudo subir el plano"));
    if (!reemplazar) setPlanoIdx(planos.length);
    setAviso(reemplazar ? "Imagen del plano reemplazada; los globos se conservan." : "Plano subido. Ahora ubica las piezas.");
    setVersion((v) => v + 1);
  };

  const renombrarPlano = async () => {
    if (!planoBase || renombrando === null) return;
    const nombre = renombrando.trim();
    if (!nombre) return;
    const res = await fetch(`/api/despieces/${planoBase.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre }),
    });
    if (!res.ok) return setError(await mensajeError(res, "No se pudo renombrar el plano"));
    setRenombrando(null);
    setVersion((v) => v + 1);
  };

  const borrarPlano = async () => {
    if (!planoBase) return;
    const res = await fetch(`/api/despieces/${planoBase.id}`, { method: "DELETE" });
    setConfirmarBorrado(false);
    if (!res.ok) return setError(await mensajeError(res, "No se pudo eliminar el plano"));
    setPlanoIdx(0);
    setVersion((v) => v + 1);
  };

  // ---------- Globos ----------
  const cambiarGlobos = (nuevos: MarcadorPlano[]) => {
    setMarcadores(nuevos);
    setSucio(true);
    setAviso("");
  };

  const clicEnPlano = (x: number, y: number) => {
    if (piezaSel == null) return;
    const existentes = marcadores.map((m, i) => ({ m, i })).filter(({ m }) => m.piezaId === piezaSel);
    if (existentes.length > 0 && !agregarOtro) {
      // Mueve el globo elegido (o el único) de la pieza
      const objetivo = existentes.find(({ i }) => i === marcadorSel) ?? existentes[0];
      cambiarGlobos(marcadores.map((m, i) => (i === objetivo.i ? { ...m, x, y } : m)));
      setMarcadorSel(objetivo.i);
      return;
    }
    cambiarGlobos([...marcadores, { piezaId: piezaSel, x, y }]);
    setMarcadorSel(marcadores.length);
    setAgregarOtro(false);
  };

  const quitarGlobo = (indice: number) => {
    cambiarGlobos(marcadores.filter((_, i) => i !== indice));
    setMarcadorSel(null);
  };

  const guardarGlobos = async () => {
    if (!planoBase) return;
    setGuardando(true);
    setError("");
    const res = await fetch(`/api/despieces/${planoBase.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marcadores: marcadores.map(({ piezaId, x, y }) => ({ piezaId, x, y })) }),
    });
    setGuardando(false);
    if (!res.ok) return setError(await mensajeError(res, "No se pudieron guardar los globos"));
    setAviso("Globos guardados.");
    setVersion((v) => v + 1);
  };

  // Supr o Retroceso quita el globo elegido
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const enCampo = (e.target as HTMLElement)?.closest("input, textarea, select");
      if (enCampo || marcadorSel == null) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        setMarcadores((ms) => ms.filter((_, i) => i !== marcadorSel));
        setSucio(true);
        setMarcadorSel(null);
      }
      if (e.key === "Escape") setMarcadorSel(null);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [marcadorSel]);

  // Avisar si se sale con globos sin guardar
  useEffect(() => {
    if (!sucio) return;
    const antes = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", antes);
    return () => window.removeEventListener("beforeunload", antes);
  }, [sucio]);

  // ---------- Piezas ----------
  const guardarPieza = async () => {
    if (!formPieza) return;
    const nombre = formPieza.nombre.trim();
    const codigoParte = formPieza.codigoParte.trim();
    if (!nombre || !codigoParte) return setError("La pieza necesita nombre y número de parte");
    const cuerpo = {
      id: formPieza.id ?? undefined,
      modeloId,
      nombre,
      codigoParte,
      itemNumero: formPieza.itemNumero.trim() ? Number(formPieza.itemNumero) : null,
    };
    const res = await fetch("/api/piezas", {
      method: formPieza.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    if (!res.ok) return setError(await mensajeError(res, "No se pudo guardar la pieza"));
    const guardada = await res.json();
    setFormPieza(null);
    setPiezaSel(guardada.id);
    setVersion((v) => v + 1);
  };

  const cambiarActiva = async (p: PiezaDespiece) => {
    const res = await fetch("/api/piezas", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, activo: !p.activo }),
    });
    if (!res.ok) return setError(await mensajeError(res, "No se pudo cambiar la pieza"));
    setVersion((v) => v + 1);
  };

  const alternarItem = async (piezaId: number, itemId: number) => {
    const actuales = itemsPorPieza.get(piezaId) ?? [];
    const itemIds = actuales.includes(itemId) ? actuales.filter((i) => i !== itemId) : [...actuales, itemId];
    // Actualización optimista de los vínculos
    setDatos((d) => {
      if (!d) return d;
      const itemPiezas: Record<number, number[]> = {};
      for (const [k, v] of Object.entries(d.itemPiezas)) itemPiezas[Number(k)] = v.filter((p) => p !== piezaId);
      for (const i of itemIds) itemPiezas[i] = [...(itemPiezas[i] ?? []), piezaId];
      return { ...d, itemPiezas };
    });
    const res = await fetch(`/api/modelos/${modeloId}/despiece/vinculos`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ piezaId, itemIds }),
    });
    if (!res.ok) {
      setError(await mensajeError(res, "No se pudo guardar el vínculo"));
      setVersion((v) => v + 1);
    }
  };

  const elegirPieza = (id: number) => {
    setPiezaSel((actual) => (actual === id ? null : id));
    setAgregarOtro(false);
    const primero = marcadores.findIndex((m) => m.piezaId === id);
    setMarcadorSel(primero >= 0 ? primero : null);
  };

  if (error && !datos) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
    );
  }

  const instruccion =
    piezaSel == null
      ? "Elige una pieza de la lista para ubicarla en el plano."
      : agregarOtro || !globosPorPieza.has(piezaSel)
        ? `Haz clic en el plano para poner el globo de «${pieza?.nombre}».`
        : "Haz clic en el plano para mover su globo, o arrástralo. Supr lo quita.";

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Despiece</h1>
          <div className="flex items-center text-sm text-gray-500 flex-wrap">
            <span>Configuración</span>
            <span className="mx-2 text-gray-300">/</span>
            <Link href="/configuracion/tipos-equipo" className="hover:text-gray-700">
              Tipos de equipo
            </Link>
            <span className="mx-2 text-gray-300">/</span>
            <span>{datos?.modelo.tipoEquipo.nombre ?? "…"}</span>
            <span className="mx-2 text-gray-300">/</span>
            <span className="text-brand-700 font-medium">{datos?.modelo.nombre ?? "…"}</span>
          </div>
        </div>
        {datos && (
          <p className="text-sm text-gray-500 tabular-nums">
            {planos.length} {planos.length === 1 ? "plano" : "planos"} · {datos.piezas.length} piezas
            {planoBase && sinUbicar > 0 && <span className="text-amber-700"> · {sinUbicar} sin ubicar en esta vista</span>}
          </p>
        )}
      </div>

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Cerrar aviso" className="text-red-500 hover:text-red-700">
            <X size={16} />
          </button>
        </div>
      )}

      <input
        ref={archivoNuevoRef}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void subirPlano(f, false);
        }}
      />
      <input
        ref={archivoReemplazoRef}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void subirPlano(f, true);
        }}
      />

      {/* Pestañas de planos */}
      {datos && (
        <div className="flex items-center gap-2 flex-wrap">
          {planos.map((p, i) => (
            <button
              key={p.id}
              onClick={() => {
                if (sucio && !window.confirm("Hay globos sin guardar en esta vista. ¿Cambiar de todas formas?")) return;
                setPlanoIdx(i);
              }}
              className={`px-3.5 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                i === indiceValido
                  ? "bg-graphite-900 border-graphite-900 text-white"
                  : "bg-white border-gray-200 text-gray-600 hover:border-brand-300 hover:text-brand-700"
              }`}
            >
              {p.nombre}
              <span className="ml-1.5 text-xs font-medium opacity-60 tabular-nums">{p.marcadores.length}</span>
            </button>
          ))}
          <button
            onClick={() => archivoNuevoRef.current?.click()}
            disabled={subiendo}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold border border-dashed border-brand-300 text-brand-700 hover:bg-brand-50 disabled:opacity-50"
          >
            <ImagePlus size={15} />
            {subiendo ? "Subiendo…" : planos.length === 0 ? "Subir plano" : "Agregar vista"}
          </button>
        </div>
      )}

      {datos && planos.length === 0 && (
        <button
          onClick={() => archivoNuevoRef.current?.click()}
          className="w-full rounded-2xl border-2 border-dashed border-gray-300 bg-white px-6 py-14 text-center hover:border-brand-400 hover:bg-brand-50/40 transition-colors"
        >
          <Upload size={32} className="mx-auto text-brand-600" />
          <p className="mt-3 text-base font-semibold text-gray-800">Sube el plano de despiece de {datos.modelo.nombre}</p>
          <p className="mt-1 text-sm text-gray-500">PNG, JPG o SVG, hasta 10 MB. Luego ubicas cada pieza con un clic.</p>
          <p className="mt-1 text-xs text-gray-400">Mientras no tenga plano, la inspección de este modelo funciona como siempre.</p>
        </button>
      )}

      {datos && (
        <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-4 items-start">
          {/* Piezas */}
          <aside className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
            <div className="p-3 border-b border-gray-100 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-800">Piezas del modelo</h2>
                <button
                  onClick={() => setFormPieza({ ...FORM_VACIO })}
                  className="flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                >
                  <Plus size={14} />
                  Nueva pieza
                </button>
              </div>
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por nombre, número, SKU o código"
                  className="w-full pl-8 pr-2 py-1.5 text-sm rounded-lg border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>
            </div>

            {formPieza && (
              <div className="p-3 border-b border-gray-100 bg-brand-50/50 space-y-2">
                <p className="text-xs font-semibold text-brand-800">{formPieza.id ? "Editar pieza" : "Nueva pieza"}</p>
                <div className="grid grid-cols-[64px_1fr] gap-2">
                  <input
                    value={formPieza.itemNumero}
                    onChange={(e) => setFormPieza({ ...formPieza, itemNumero: e.target.value.replace(/\D/g, "") })}
                    placeholder="N.º"
                    inputMode="numeric"
                    aria-label="Número de ítem en el despiece"
                    className="px-2 py-1.5 text-sm rounded-lg border border-gray-200 tabular-nums focus:outline-none focus:border-brand-500"
                  />
                  <input
                    value={formPieza.nombre}
                    onChange={(e) => setFormPieza({ ...formPieza, nombre: e.target.value })}
                    placeholder="Nombre de la pieza"
                    aria-label="Nombre de la pieza"
                    className="px-2 py-1.5 text-sm rounded-lg border border-gray-200 focus:outline-none focus:border-brand-500"
                  />
                </div>
                <input
                  value={formPieza.codigoParte}
                  onChange={(e) => setFormPieza({ ...formPieza, codigoParte: e.target.value })}
                  placeholder="Número de parte (SKU)"
                  aria-label="Número de parte"
                  className="w-full px-2 py-1.5 text-sm rounded-lg border border-gray-200 font-mono focus:outline-none focus:border-brand-500"
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => setFormPieza(null)} className="px-3 py-1 text-xs font-semibold text-gray-600 hover:text-gray-800">
                    Cancelar
                  </button>
                  <button
                    onClick={() => void guardarPieza()}
                    className="flex items-center gap-1 px-3 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                  >
                    <Check size={13} />
                    Guardar
                  </button>
                </div>
              </div>
            )}

            <ul
              className={`max-h-[52vh] overflow-y-auto divide-y divide-gray-50 ${
                pieza ? "lg:max-h-[30dvh]" : "lg:max-h-[calc(100dvh-26rem)]"
              }`}
            >
              {piezasFiltradas.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-gray-400">
                  {datos.piezas.length === 0 ? "Este modelo aún no tiene piezas. Crea la primera." : "Ninguna pieza coincide."}
                </li>
              )}
              {piezasFiltradas.map((p) => {
                const globos = globosPorPieza.get(p.id) ?? 0;
                const elegida = p.id === piezaSel;
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => elegirPieza(p.id)}
                      className={`w-full flex items-start gap-2.5 px-3 py-2 text-left transition-colors ${
                        elegida ? "bg-brand-50" : "hover:bg-gray-50"
                      } ${p.activo ? "" : "opacity-50"}`}
                    >
                      <span
                        className={`mt-0.5 flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ${
                          elegida ? "bg-brand-600 text-white" : globos > 0 ? "bg-graphite-800 text-white" : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {p.itemNumero ?? "•"}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-gray-800 leading-snug">{p.nombre}</span>
                        <span className="block text-[11px] font-mono text-gray-500 truncate">{p.codigoParte || "sin SKU"}</span>
                        <CodigosEnLista codigos={p.codigos} />
                      </span>
                      {planoBase &&
                        (globos > 0 ? (
                          <MapPin size={14} className="mt-1 text-brand-600 shrink-0" aria-label={`${globos} globo(s)`} />
                        ) : (
                          <span className="mt-0.5 text-[10px] font-semibold text-amber-700 shrink-0">sin ubicar</span>
                        ))}
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* Detalle de la pieza elegida */}
            {pieza && (
              <div className="border-t border-gray-100 p-3 space-y-3 bg-gray-50/60">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-gray-700 truncate">
                    {pieza.itemNumero != null ? `${pieza.itemNumero}. ` : ""}
                    {pieza.nombre}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() =>
                        setFormPieza({
                          id: pieza.id,
                          itemNumero: pieza.itemNumero != null ? String(pieza.itemNumero) : "",
                          nombre: pieza.nombre,
                          codigoParte: pieza.codigoParte,
                        })
                      }
                      className="p-1 rounded-md text-amber-600 hover:bg-amber-50"
                      aria-label="Editar pieza"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => void cambiarActiva(pieza)}
                      className="px-2 py-0.5 rounded-md text-[11px] font-semibold border border-gray-200 text-gray-600 hover:bg-white"
                    >
                      {pieza.activo ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                </div>

                {planoBase && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setAgregarOtro(true)}
                      disabled={!globosPorPieza.has(pieza.id)}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40 ${
                        agregarOtro ? "border-brand-500 bg-brand-50 text-brand-800" : "border-gray-200 text-gray-600 hover:bg-white"
                      }`}
                    >
                      <Plus size={13} />
                      Otro globo
                    </button>
                    <button
                      onClick={() => marcadorSel != null && quitarGlobo(marcadorSel)}
                      disabled={marcadorSel == null || marcadores[marcadorSel]?.piezaId !== pieza.id}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-gray-200 text-red-600 hover:bg-red-50 disabled:opacity-40"
                    >
                      <Trash2 size={13} />
                      Quitar globo
                    </button>
                  </div>
                )}

                <CodigosPieza
                  piezaId={pieza.id}
                  codigos={pieza.codigos ?? []}
                  catalogos={catalogos}
                  onCambio={() => setVersion((v) => v + 1)}
                  onError={setError}
                />

                <div>
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
                    <Link2 size={12} />
                    Ítems del checklist que la revisan
                  </p>
                  {items.length === 0 ? (
                    <p className="text-xs text-gray-400">No hay ítems de checklist activos.</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                      {items.map((it) => {
                        const marcado = (itemsPorPieza.get(pieza.id) ?? []).includes(it.id);
                        return (
                          <label key={it.id} className="flex items-start gap-2 text-xs text-gray-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={marcado}
                              onChange={() => void alternarItem(pieza.id, it.id)}
                              className="mt-0.5 accent-brand-600"
                            />
                            <span>{it.nombre}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </aside>

          {/* Plano */}
          {planoEditado && (
            <section className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-gray-100">
                {renombrando !== null ? (
                  <div className="flex items-center gap-2">
                    <input
                      autoFocus
                      value={renombrando}
                      onChange={(e) => setRenombrando(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void renombrarPlano();
                        if (e.key === "Escape") setRenombrando(null);
                      }}
                      className="px-2 py-1 text-sm rounded-lg border border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                      aria-label="Nombre del plano"
                    />
                    <button onClick={() => void renombrarPlano()} className="p-1 rounded-md text-brand-700 hover:bg-brand-50" aria-label="Guardar nombre">
                      <Check size={16} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setRenombrando(planoEditado.nombre)}
                    className="flex items-center gap-1.5 text-sm font-bold text-gray-800 hover:text-brand-700"
                    title="Renombrar"
                  >
                    {planoEditado.nombre}
                    <Pencil size={13} className="text-gray-400" />
                  </button>
                )}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => archivoReemplazoRef.current?.click()}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50"
                  >
                    <RefreshCw size={13} />
                    Reemplazar imagen
                  </button>
                  {confirmarBorrado ? (
                    <span className="flex items-center gap-1.5 text-xs">
                      <span className="text-red-700 font-semibold">¿Eliminar plano y sus globos?</span>
                      <button onClick={() => void borrarPlano()} className="px-2 py-1 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700">
                        Eliminar
                      </button>
                      <button onClick={() => setConfirmarBorrado(false)} className="px-2 py-1 rounded-lg text-gray-600 hover:bg-gray-100">
                        No
                      </button>
                    </span>
                  ) : (
                    <button
                      onClick={() => setConfirmarBorrado(true)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      aria-label="Eliminar plano"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>

              <div
                className={`flex items-center gap-2 px-4 py-2 text-xs border-b border-gray-100 ${
                  piezaSel != null ? "bg-brand-50 text-brand-800" : "bg-gray-50 text-gray-500"
                }`}
              >
                <MousePointerClick size={14} className="shrink-0" />
                <span>{instruccion}</span>
              </div>

              <div className="h-[62vh] lg:h-[calc(100dvh-17rem)] min-h-[380px] bg-[radial-gradient(circle,_#e5e7eb_1px,_transparent_1px)] [background-size:16px_16px]">
                <PlanoDespiece
                  ref={planoRef}
                  plano={planoEditado}
                  piezas={piezasMap}
                  resaltadas={piezaSel != null ? [piezaSel] : []}
                  marcadorActivo={marcadorSel}
                  onPlanoClick={clicEnPlano}
                  cursorPlano={piezaSel != null ? "crosshair" : undefined}
                  onMarcadorClick={(piezaId, indice) => {
                    setPiezaSel(piezaId);
                    setMarcadorSel(indice);
                    setAgregarOtro(false);
                  }}
                  onMarcadorArrastrado={(indice, x, y) => {
                    cambiarGlobos(marcadores.map((m, i) => (i === indice ? { ...m, x, y } : m)));
                    setMarcadorSel(indice);
                    setPiezaSel(marcadores[indice].piezaId);
                  }}
                />
              </div>
            </section>
          )}
        </div>
      )}

      {/* Barra de guardado */}
      {planoBase && (sucio || aviso) && (
        <div className="fixed inset-x-0 sobre-barra-inferior z-40 border-t border-graphite-800 bg-graphite-950/95 backdrop-blur px-4 py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="text-sm text-gray-300">
              {sucio ? `Cambios sin guardar en «${planoBase.nombre}»` : aviso}
            </p>
            {sucio && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setReinicio((r) => r + 1)}
                  className="px-3 py-1.5 rounded-lg text-sm font-semibold text-gray-300 hover:text-white"
                >
                  Descartar
                </button>
                <button
                  onClick={() => void guardarGlobos()}
                  disabled={guardando}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-400 text-brand-ink text-sm font-bold disabled:opacity-60"
                >
                  <Save size={15} />
                  {guardando ? "Guardando…" : "Guardar globos"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
