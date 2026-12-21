"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilePlus2, ShoppingCart, X } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { EstadoOrden, ROLES_GESTION } from "@/app/components/ordenes/Lineas";
import { ESTADOS_ORDEN, ETIQUETA_ESTADO_ORDEN, fechaCorta, type EstadoOrden as Estado } from "@/lib/ordenes-tipos";

type OrdenFila = {
  id: number;
  numero: string;
  fecha: string;
  estado: Estado;
  observacion: string | null;
  catalogoCliente: { nombre: string };
  ubicacion: { id: number; nombre: string } | null;
  jornadaId: number | null;
  creadaPor: { user: string };
  lineas: number;
  unidades: number;
};

type Ubicacion = { id: number; nombre: string };

export default function OrdenesCompraPage() {
  const router = useRouter();
  const role = useAuthStore((s) => s.role);
  const puedeCrear = ROLES_GESTION.includes(role ?? "");

  const [ordenes, setOrdenes] = useState<OrdenFila[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [estado, setEstado] = useState<Estado | "">("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [ubicacionId, setUbicacionId] = useState("");

  useEffect(() => {
    fetch("/api/ubicaciones")
      .then((r) => (r.ok ? r.json() : []))
      .then((d: Ubicacion[]) => setUbicaciones(d))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let vigente = true;
    const q = new URLSearchParams();
    if (estado) q.set("estado", estado);
    if (desde) q.set("desde", desde);
    if (hasta) q.set("hasta", hasta);
    if (ubicacionId) q.set("ubicacionId", ubicacionId);
    fetch(`/api/ordenes-compra?${q}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: OrdenFila[]) => {
        if (!vigente) return;
        setOrdenes(d);
        setError("");
      })
      .catch(() => vigente && setError("No se pudieron cargar las órdenes de compra."))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [estado, desde, hasta, ubicacionId]);

  const hayFiltros = estado || desde || hasta || ubicacionId;

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Órdenes de compra</h1>
          <p className="text-sm text-gray-500">Piezas y cantidades a pedir, con el código del cliente y el SKU Poliway. Sin precios.</p>
        </div>
        {puedeCrear && (
          <Link
            href="/ordenes-compra/nueva"
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-xl shadow-sm"
          >
            <FilePlus2 size={18} />
            Nueva orden
          </Link>
        )}
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por estado">
          {(["", ...ESTADOS_ORDEN] as const).map((e) => (
            <button
              key={e || "todas"}
              onClick={() => setEstado(e)}
              aria-pressed={estado === e}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
                estado === e ? "bg-graphite-900 border-graphite-900 text-white" : "bg-white border-gray-200 text-gray-600 hover:border-brand-300"
              }`}
            >
              {e ? ETIQUETA_ESTADO_ORDEN[e] : "Todas"}
            </button>
          ))}
        </div>
        <label className="text-xs font-semibold text-gray-500">
          Desde
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="mt-1 block px-2 py-1.5 text-sm rounded-lg border border-gray-200" />
        </label>
        <label className="text-xs font-semibold text-gray-500">
          Hasta
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="mt-1 block px-2 py-1.5 text-sm rounded-lg border border-gray-200" />
        </label>
        <label className="text-xs font-semibold text-gray-500">
          Ubicación
          <select value={ubicacionId} onChange={(e) => setUbicacionId(e.target.value)} className="mt-1 block px-2 py-1.5 text-sm rounded-lg border border-gray-200 max-w-64">
            <option value="">Todas</option>
            {ubicaciones.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        </label>
        {hayFiltros && (
          <button
            onClick={() => {
              setEstado("");
              setDesde("");
              setHasta("");
              setUbicacionId("");
            }}
            className="flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800"
          >
            <X size={14} />
            Quitar filtros
          </button>
        )}
      </div>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        {cargando ? (
          <p className="px-4 py-10 text-center text-sm text-gray-400">Cargando…</p>
        ) : ordenes.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <ShoppingCart size={30} className="mx-auto text-brand-600" />
            <p className="mt-3 font-semibold text-gray-800">{hayFiltros ? "Ninguna orden coincide con los filtros" : "Aún no hay órdenes de compra"}</p>
            {puedeCrear && !hayFiltros && (
              <p className="mt-1 text-sm text-gray-500">Crea una desde una jornada con piezas en falla o agrega piezas a mano.</p>
            )}
          </div>
        ) : (
          <>
          {/* Teléfono: tarjetas (la tabla queda desde 768 px) */}
          <ul className="md:hidden divide-y divide-gray-100">
            {ordenes.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/ordenes-compra/${o.id}`}
                  className={`block px-4 py-3 active:bg-brand-50/40 ${o.estado === "ANULADA" ? "text-gray-400" : ""}`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-sm font-bold ${o.estado === "ANULADA" ? "" : "text-graphite-900"}`}>{o.numero}</span>
                    <span className="ml-auto shrink-0">
                      <EstadoOrden estado={o.estado} />
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm truncate">
                    {o.ubicacion?.nombre ?? "Sin ubicación"}
                    {o.jornadaId ? <span className="text-gray-400"> · Jornada #{o.jornadaId}</span> : null}
                  </p>
                  <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-gray-500">
                    <span className="tabular-nums">{fechaCorta(o.fecha)}</span>
                    <span>
                      {o.lineas} {o.lineas === 1 ? "línea" : "líneas"} · <span className="font-semibold tabular-nums">{o.unidades}</span> u.
                    </span>
                    <span>Códigos de {o.catalogoCliente.nombre}</span>
                    <span>Por {o.creadaPor.user}</span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Número</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Fecha</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Estado</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Ubicación</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Códigos de</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Líneas</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Unidades</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Creada por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ordenes.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => router.push(`/ordenes-compra/${o.id}`)}
                    className={`cursor-pointer hover:bg-brand-50/40 ${o.estado === "ANULADA" ? "text-gray-400" : ""}`}
                  >
                    <td className="px-4 py-2.5">
                      <Link href={`/ordenes-compra/${o.id}`} className="font-mono font-bold text-graphite-900 hover:text-brand-700" onClick={(e) => e.stopPropagation()}>
                        {o.numero}
                      </Link>
                      {o.jornadaId && <span className="block text-[11px] text-gray-400">Jornada #{o.jornadaId}</span>}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums whitespace-nowrap">{fechaCorta(o.fecha)}</td>
                    <td className="px-3 py-2.5">
                      <EstadoOrden estado={o.estado} />
                    </td>
                    <td className="px-3 py-2.5">{o.ubicacion?.nombre ?? "—"}</td>
                    <td className="px-3 py-2.5 text-gray-600">{o.catalogoCliente.nombre}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{o.lineas}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{o.unidades}</td>
                    <td className="px-3 py-2.5 text-gray-600">{o.creadaPor.user}</td>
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
