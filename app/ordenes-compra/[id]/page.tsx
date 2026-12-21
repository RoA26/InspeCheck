"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Ban, Copy, FileSpreadsheet, Printer, Save, Send, X } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { Botones, Dialogo, DialogoConfirmar } from "@/app/components/jornada/Dialogos";
import {
  BuscadorPiezas, EstadoOrden, ROLES_GESTION, TablaLineas, agregarPieza, lineasParaGuardar, lineasValidas, type LineaEditable,
} from "@/app/components/ordenes/Lineas";
import { requiereAviso } from "@/lib/codigos";
import { fechaCorta, fechaHora, type OrdenCompraJson } from "@/lib/ordenes-tipos";

type Catalogo = { id: number; nombre: string; activo: boolean };
type Ubicacion = { id: number; nombre: string };
type Cabecera = { fecha: string; catalogoClienteId: number; ubicacionId: string; observacion: string };

const aEditables = (o: OrdenCompraJson): LineaEditable[] => o.lineas.map((l) => ({ ...l, observacion: l.observacion ?? "" }));
const aCabecera = (o: OrdenCompraJson): Cabecera => ({
  fecha: o.fecha.slice(0, 10),
  catalogoClienteId: o.catalogoCliente.id,
  ubicacionId: o.ubicacion ? String(o.ubicacion.id) : "",
  observacion: o.observacion ?? "",
});
const firma = (c: Cabecera | null, l: LineaEditable[]) =>
  JSON.stringify([c, l.map((x) => [x.piezaId, x.cantidad, x.observacion])]);

export default function OrdenCompraPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id);
  const router = useRouter();
  const role = useAuthStore((s) => s.role);

  const [orden, setOrden] = useState<OrdenCompraJson | null>(null);
  const [catalogos, setCatalogos] = useState<Catalogo[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [cabecera, setCabecera] = useState<Cabecera | null>(null);
  const [lineas, setLineas] = useState<LineaEditable[]>([]);
  const [guardada, setGuardada] = useState("");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [dialogo, setDialogo] = useState<"emitir" | "anular" | "duplicar" | null>(null);
  const [motivo, setMotivo] = useState("");

  const cargarEn = (o: OrdenCompraJson) => {
    const c = aCabecera(o);
    const l = aEditables(o);
    setOrden(o);
    setCabecera(c);
    setLineas(l);
    setGuardada(firma(c, l));
  };

  useEffect(() => {
    let vigente = true;
    Promise.all([
      fetch(`/api/ordenes-compra/${id}`).then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || "No se pudo cargar la orden");
        return d as OrdenCompraJson;
      }),
      fetch("/api/catalogos-codigos").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/ubicaciones").then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([o, cats, ubs]: [OrdenCompraJson, Catalogo[], Ubicacion[]]) => {
        if (!vigente) return;
        const c = aCabecera(o);
        const l = aEditables(o);
        setOrden(o);
        setCabecera(c);
        setLineas(l);
        setGuardada(firma(c, l));
        setCatalogos(cats);
        setUbicaciones(ubs);
      })
      .catch((e: Error) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [id]);

  const editable = !!orden && orden.estado === "BORRADOR" && ROLES_GESTION.includes(role ?? "");
  const gestiona = ROLES_GESTION.includes(role ?? "");
  const sucio = editable && firma(cabecera, lineas) !== guardada;

  // Aviso del navegador si se cierra con cambios sin guardar
  useEffect(() => {
    if (!sucio) return;
    const antes = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", antes);
    return () => window.removeEventListener("beforeunload", antes);
  }, [sucio]);

  const guardar = async (c = cabecera): Promise<boolean> => {
    if (!c) return false;
    if (!lineasValidas(lineas)) {
      setError("Revisa las cantidades: deben ser enteros mayores que cero");
      return false;
    }
    setOcupado(true);
    setError("");
    const res = await fetch(`/api/ordenes-compra/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fecha: c.fecha,
        catalogoClienteId: c.catalogoClienteId,
        ubicacionId: c.ubicacionId || null,
        observacion: c.observacion,
        lineas: lineasParaGuardar(lineas),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setOcupado(false);
    if (!res.ok) {
      setError(data.message || "No se pudo guardar la orden");
      return false;
    }
    cargarEn(data as OrdenCompraJson);
    return true;
  };

  const accion = async (cuerpo: Record<string, string>) => {
    setOcupado(true);
    setError("");
    const res = await fetch(`/api/ordenes-compra/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const data = await res.json().catch(() => ({}));
    setOcupado(false);
    if (!res.ok) {
      setError(data.message || "No se pudo completar la acción");
      return null;
    }
    return data;
  };

  const emitir = async () => {
    if (sucio && !(await guardar())) return setDialogo(null);
    const o = await accion({ accion: "emitir" });
    setDialogo(null);
    if (o) {
      cargarEn(o as OrdenCompraJson);
      setAviso(`Orden ${o.numero} emitida: sus códigos y nombres quedaron congelados.`);
    }
  };

  const anular = async () => {
    if (!motivo.trim()) return setError("Escribe el motivo de la anulación");
    const o = await accion({ accion: "anular", motivo });
    if (o) {
      setDialogo(null);
      setMotivo("");
      cargarEn(o as OrdenCompraJson);
      setAviso(`Orden ${o.numero} anulada.`);
    }
  };

  const duplicar = async () => {
    const nueva = await accion({ accion: "duplicar" });
    setDialogo(null);
    if (nueva) router.push(`/ordenes-compra/${nueva.id}`);
  };

  if (error && !orden) {
    return <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>;
  }
  if (!orden || !cabecera) return <p className="text-sm text-gray-400">Cargando…</p>;

  const catalogoNombre = catalogos.find((c) => c.id === cabecera.catalogoClienteId)?.nombre ?? orden.catalogoCliente.nombre;
  const conAviso = lineas.filter((l) => !l.codigoCliente || requiereAviso(l.estadoCodigo)).length;
  const campo = "mt-1 block w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm normal-case font-normal text-gray-800";

  return (
    <div className="space-y-5 pb-24 max-w-6xl">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <Link href="/ordenes-compra" className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 w-fit">
            <ArrowLeft size={15} />
            Órdenes de compra
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">{orden.numero}</h1>
            <EstadoOrden estado={orden.estado} />
          </div>
          <p className="text-sm text-gray-500">
            Creada por {orden.creadaPor.user} el {fechaHora(orden.createdAt)}
            {orden.emitidaPor && ` · emitida por ${orden.emitidaPor.user} el ${fechaHora(orden.emitidaAt)}`}
            {orden.anuladaPor && ` · anulada por ${orden.anuladaPor.user} el ${fechaHora(orden.anuladaAt)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/ordenes-compra/${id}/excel`}
            download
            className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            onClick={(e) => {
              if (sucio) {
                e.preventDefault();
                setError("Guarda los cambios antes de exportar");
              }
            }}
          >
            <FileSpreadsheet size={16} className="text-brand-700" />
            Excel
          </a>
          <Link
            href={`/ordenes-compra/${id}/imprimir`}
            target="_blank"
            className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            <Printer size={16} />
            Imprimir / PDF
          </Link>
          {gestiona && (
            <button
              onClick={() => setDialogo("duplicar")}
              className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              <Copy size={16} />
              Duplicar
            </button>
          )}
          {gestiona && orden.estado !== "ANULADA" && (
            <button
              onClick={() => {
                setError("");
                setDialogo("anular");
              }}
              className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
            >
              <Ban size={16} />
              Anular
            </button>
          )}
          {editable && (
            <button
              onClick={() => setDialogo("emitir")}
              disabled={lineas.length === 0}
              className="flex items-center gap-1.5 rounded-xl bg-graphite-900 px-4 py-2 text-sm font-bold text-white hover:bg-graphite-800 disabled:opacity-50"
            >
              <Send size={16} />
              Emitir
            </button>
          )}
        </div>
      </div>

      {aviso && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm text-brand-800">
          <span>{aviso}</span>
          <button onClick={() => setAviso("")} aria-label="Cerrar aviso">
            <X size={16} />
          </button>
        </div>
      )}
      {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}
      {orden.estado === "ANULADA" && orden.motivoAnulacion && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          <strong>Motivo de anulación:</strong> {orden.motivoAnulacion}
        </p>
      )}
      {orden.congelada && (
        <p className="text-xs text-gray-500">
          Los nombres y códigos de esta orden se congelaron al {orden.estado === "EMITIDA" ? "emitirla" : "anularla"}: no cambian si después se edita el catálogo.
        </p>
      )}

      {/* Encabezado */}
      <section className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-4">
        <label className="text-xs font-semibold uppercase text-gray-500">
          Fecha
          {editable ? (
            <input type="date" value={cabecera.fecha} onChange={(e) => setCabecera({ ...cabecera, fecha: e.target.value })} className={campo} />
          ) : (
            <span className="mt-1 block text-sm normal-case font-semibold text-gray-800">{fechaCorta(orden.fecha)}</span>
          )}
        </label>
        <label className="text-xs font-semibold uppercase text-gray-500">
          Códigos de cliente
          {editable ? (
            <select
              value={cabecera.catalogoClienteId}
              onChange={(e) => {
                const c = { ...cabecera, catalogoClienteId: Number(e.target.value) };
                setCabecera(c);
                // Se guarda al momento para traer los códigos del nuevo catálogo
                void guardar(c);
              }}
              disabled={ocupado}
              className={campo}
            >
              {catalogos
                .filter((c) => c.activo || c.id === orden.catalogoCliente.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
            </select>
          ) : (
            <span className="mt-1 block text-sm normal-case font-semibold text-gray-800">{orden.catalogoCliente.nombre}</span>
          )}
        </label>
        <label className="text-xs font-semibold uppercase text-gray-500">
          Ubicación
          {editable ? (
            <select value={cabecera.ubicacionId} onChange={(e) => setCabecera({ ...cabecera, ubicacionId: e.target.value })} className={campo}>
              <option value="">Sin ubicación</option>
              {ubicaciones.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>
          ) : (
            <span className="mt-1 block text-sm normal-case font-semibold text-gray-800">{orden.ubicacion?.nombre ?? "—"}</span>
          )}
        </label>
        <div className="text-xs font-semibold uppercase text-gray-500">
          Jornada de origen
          <span className="mt-1 block text-sm normal-case font-semibold text-gray-800">
            {orden.jornada ? `#${orden.jornada.id} · ${fechaCorta(orden.jornada.fecha)}` : "—"}
          </span>
        </div>
        <label className="text-xs font-semibold uppercase text-gray-500 md:col-span-4">
          Observación
          {editable ? (
            <input
              value={cabecera.observacion}
              onChange={(e) => setCabecera({ ...cabecera, observacion: e.target.value })}
              maxLength={1000}
              placeholder="Opcional"
              className={campo}
            />
          ) : (
            <span className="mt-1 block text-sm normal-case font-normal text-gray-800">{orden.observacion || "—"}</span>
          )}
        </label>
      </section>

      {/* Líneas */}
      <section className="bg-white rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
          <h2 className="font-bold text-gray-900">
            Piezas <span className="ml-1 text-sm font-medium text-gray-500 tabular-nums">{lineas.length}</span>
          </h2>
          {conAviso > 0 && (
            <p className="text-xs font-semibold text-amber-700">
              {conAviso} {conAviso === 1 ? "línea tiene" : "líneas tienen"} el código sin confirmar o sin código
            </p>
          )}
        </div>
        {editable && (
          <div className="p-4 pb-2">
            <BuscadorPiezas catalogoId={cabecera.catalogoClienteId} onElegir={(p) => setLineas(agregarPieza(lineas, p))} />
          </div>
        )}
        <TablaLineas lineas={lineas} catalogo={catalogoNombre} editable={editable} onCambiar={setLineas} />
      </section>

      {/* Barra de guardado */}
      {sucio && (
        <div className="fixed inset-x-0 sobre-barra-inferior z-40 border-t border-graphite-800 bg-graphite-950/95 backdrop-blur px-4 py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="text-sm text-gray-300">Cambios sin guardar en {orden.numero}</p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setCabecera(aCabecera(orden));
                  setLineas(aEditables(orden));
                }}
                className="px-3 py-1.5 rounded-lg text-sm font-semibold text-gray-300 hover:text-white"
              >
                Descartar
              </button>
              <button
                onClick={() => void guardar()}
                disabled={ocupado}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-400 text-brand-ink text-sm font-bold disabled:opacity-60"
              >
                <Save size={15} />
                {ocupado ? "Guardando…" : "Guardar borrador"}
              </button>
            </div>
          </div>
        </div>
      )}

      {dialogo === "emitir" && (
        <DialogoConfirmar
          titulo={`Emitir ${orden.numero}`}
          mensaje={
            <>
              <p>
                La orden pasará a <strong>emitida</strong> con {lineas.length} {lineas.length === 1 ? "línea" : "líneas"}. Los nombres, SKU y
                códigos quedan congelados y ya no se podrá editar; solo anular o duplicar.
              </p>
              {conAviso > 0 && (
                <p className="text-amber-800">
                  Atención: {conAviso} {conAviso === 1 ? "línea tiene" : "líneas tienen"} el código por revisar, dudoso o sin código.
                </p>
              )}
              {sucio && <p>Antes se guardarán los cambios pendientes.</p>}
            </>
          }
          confirmar="Emitir"
          ocupado={ocupado}
          error={error}
          onConfirmar={() => void emitir()}
          onCerrar={() => setDialogo(null)}
        />
      )}

      {dialogo === "duplicar" && (
        <DialogoConfirmar
          titulo={`Duplicar ${orden.numero}`}
          mensaje={<p>Se creará un borrador nuevo, con fecha de hoy, con las mismas piezas, cantidades y catálogo. Los códigos se leerán de nuevo del catálogo.</p>}
          confirmar="Duplicar"
          ocupado={ocupado}
          error={error}
          onConfirmar={() => void duplicar()}
          onCerrar={() => setDialogo(null)}
        />
      )}

      {dialogo === "anular" && (
        <Dialogo titulo={`Anular ${orden.numero}`} onCerrar={() => setDialogo(null)} ocupado={ocupado}>
          <p className="text-sm text-gray-600">
            La orden quedará <strong>anulada</strong>: se sigue viendo en la lista y se puede duplicar, pero ya no se edita ni se emite.
          </p>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-gray-500">Motivo (obligatorio)</span>
            <textarea
              data-foco
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Ej.: pedido duplicado, el cliente cambió las cantidades"
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-400 resize-none"
            />
          </label>
          {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
          <Botones confirmar="Anular orden" peligro onConfirmar={() => void anular()} onCerrar={() => setDialogo(null)} ocupado={ocupado} />
        </Dialogo>
      )}
    </div>
  );
}
