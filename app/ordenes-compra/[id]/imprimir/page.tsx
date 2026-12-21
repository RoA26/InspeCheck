"use client";

import { use, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { BRAND, ICONO_APP_SVG } from "@/lib/brand";
import { ETIQUETA_ESTADO, SIN_CODIGO, requiereAviso } from "@/lib/codigos";
import { ETIQUETA_ESTADO_ORDEN, encabezadosLineas, fechaCorta, fechaHora, type OrdenCompraJson } from "@/lib/ordenes-tipos";

type LogoDoc = { id: number; nombre: string; url: string };

// Logo de la app para el pie de cada página impresa
// (con tamaño fijo: en el margen de la hoja la imagen no se puede escalar con CSS)
const ICONO_PIE = `url("data:image/svg+xml;utf8,${encodeURIComponent(ICONO_APP_SVG.replace("<svg ", '<svg width="11" height="11" '))}")`;

/**
 * Orden de compra para imprimir o guardar como PDF: mismo contenido que el
 * Excel, con los logos arriba (el último a la derecha) y, en cada página, el
 * pie «Generado con InspeCheck» y «Página X de Y · fecha».
 */
export default function ImprimirOrdenPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id);
  const [orden, setOrden] = useState<OrdenCompraJson | null>(null);
  const [error, setError] = useState("");
  const [logos, setLogos] = useState<LogoDoc[]>([]);
  const [generada] = useState(() => fechaHora(new Date().toISOString()));

  useEffect(() => {
    fetch(`/api/ordenes-compra/${id}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.message || "No se pudo cargar la orden");
        return d as OrdenCompraJson;
      })
      .then((o) => {
        setOrden(o);
        document.title = o.numero;
      })
      .catch((e: Error) => setError(e.message));
    fetch("/api/logos")
      .then((r) => (r.ok ? r.json() : []))
      .then((ls: LogoDoc[]) => setLogos(Array.isArray(ls) ? ls : []))
      .catch(() => setLogos([]));
  }, [id]);

  if (error) return <p className="p-8 text-sm text-red-700">{error}</p>;
  if (!orden) return <p className="p-8 text-sm text-gray-400">Cargando…</p>;

  const anulada = orden.estado === "ANULADA";
  const datos: [string, string][] = [
    ["Número", orden.numero],
    ["Fecha", fechaCorta(orden.fecha)],
    ["Estado", ETIQUETA_ESTADO_ORDEN[orden.estado]],
    ["Códigos de", orden.catalogoCliente.nombre],
    ["Ubicación", orden.ubicacion?.nombre ?? "—"],
    ["Jornada de origen", orden.jornada ? `#${orden.jornada.id} · ${fechaCorta(orden.jornada.fecha)}` : "—"],
    ["Creada por", orden.creadaPor.user],
    anulada
      ? ["Anulada por", `${orden.anuladaPor?.user ?? ""} · ${fechaHora(orden.anuladaAt)}`]
      : ["Emitida por", orden.emitidaPor ? `${orden.emitidaPor.user} · ${fechaHora(orden.emitidaAt)}` : "—"],
  ];
  const encabezados = encabezadosLineas(orden.catalogoCliente.nombre);
  const izquierda = logos.length > 1 ? logos.slice(0, -1) : logos;
  const derecha = logos.length > 1 ? logos.slice(-1) : [];
  const imagenLogo = (l: LogoDoc) => (
    // eslint-disable-next-line @next/next/no-img-element -- imagen servida por la API
    <img key={l.id} src={l.url} alt={l.nombre} className="h-12 max-w-[220px] object-contain" />
  );
  const texto = (t: string) => `"${t.replace(/"/g, "'")}"`;

  return (
    <div className="min-h-screen bg-white text-graphite-950 print:min-h-0">
      {/* Pie de cada página impresa (márgenes de la hoja; Chrome y Edge) */}
      <style>{`@page {
  margin: 12mm 10mm 14mm;
  @bottom-left { content: ${ICONO_PIE} ${texto(`  Generado con ${BRAND.nombre}`)}; font: 8pt sans-serif; color: #6b7280; }
  @bottom-right { content: "Página " counter(page) " de " counter(pages) ${texto(` · ${generada}`)}; font: 8pt sans-serif; color: #6b7280; }
}
@media print { html, body { background: #fff !important; } }`}</style>
      <div className="print:hidden sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-gray-200 bg-white/95 px-6 py-3 backdrop-blur">
        <p className="text-sm text-gray-500">Vista para imprimir. Para PDF, elige «Guardar como PDF» en el diálogo de impresión.</p>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 rounded-xl bg-graphite-900 px-4 py-2 text-sm font-bold text-white hover:bg-graphite-800"
        >
          <Printer size={16} />
          Imprimir
        </button>
      </div>

      <article className="mx-auto max-w-[1100px] p-8 print:p-0 print:max-w-none text-[13px]">
        {logos.length > 0 && (
          <div className="mb-3 flex items-center justify-between gap-6 border-b-2 border-brand-600 pb-3 print:[print-color-adjust:exact]">
            <div className="flex items-center gap-6">{izquierda.map(imagenLogo)}</div>
            <div className="flex items-center gap-6">{derecha.map(imagenLogo)}</div>
          </div>
        )}
        <header className="flex items-center justify-between gap-4 rounded-lg bg-graphite-950 px-5 py-4 text-white print:[print-color-adjust:exact]">
          <p className="text-xl font-bold">Orden de compra</p>
          <div className="text-right">
            <p className="text-xs uppercase tracking-widest text-graphite-400">Número</p>
            <p className="font-mono text-2xl font-bold">
              {orden.numero}
              {anulada && <span className="ml-2 text-red-400">· ANULADA</span>}
            </p>
          </div>
        </header>

        <dl className="mt-4 grid grid-cols-2 md:grid-cols-4 print:grid-cols-4 border-l border-t border-gray-300">
          {datos.map(([e, v]) => (
            <div key={e} className="border-b border-r border-gray-300 px-3 py-1.5">
              <dt className="text-[10px] font-bold uppercase tracking-wide text-graphite-700">{e}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {anulada && orden.motivoAnulacion && (
          <p className="mt-2 border border-red-300 px-3 py-1.5 text-red-800">
            <strong>Motivo de anulación:</strong> {orden.motivoAnulacion}
          </p>
        )}
        {orden.observacion && (
          <p className="mt-2 border border-gray-300 px-3 py-1.5">
            <strong className="text-graphite-700">Observación:</strong> {orden.observacion}
          </p>
        )}

        {/* En pantalla chica la tabla se desplaza de lado; al imprimir, entera */}
        <div className="mt-4 overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-graphite-700 text-white print:[print-color-adjust:exact]">
                {encabezados.map((t) => (
                  <th key={t} className="border border-gray-300 px-2 py-1.5 text-[11px] font-bold">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orden.lineas.map((l) => {
                const aviso = l.codigoCliente && requiereAviso(l.estadoCodigo) ? ETIQUETA_ESTADO[l.estadoCodigo!] : "";
                return (
                  <tr key={l.id} className="break-inside-avoid">
                    <td className="border border-gray-300 px-2 py-1.5 text-center">{l.item}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{l.nombrePieza}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{l.modeloNombre}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-center">{l.itemNumero ?? ""}</td>
                    <td className="border border-gray-300 px-2 py-1.5">
                      {l.codigoCliente ? <span className="font-mono font-bold">{l.codigoCliente}</span> : <span className="italic text-gray-400">{SIN_CODIGO}</span>}
                    </td>
                    <td
                      className={`border border-gray-300 px-2 py-1.5 text-center text-[11px] font-bold ${
                        aviso ? "bg-amber-50 text-amber-800 print:[print-color-adjust:exact]" : ""
                      }`}
                    >
                      {aviso}
                    </td>
                    <td className="border border-gray-300 px-2 py-1.5 font-mono">{l.skuPoliway ?? ""}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-center text-sm font-bold">{l.cantidad}</td>
                    <td className="border border-gray-300 px-2 py-1.5">{l.observacion ?? ""}</td>
                  </tr>
                );
              })}
            </tbody>
            {/* Como grupo normal: el total sale una vez, al final, y no en cada página */}
            <tfoot className="[display:table-row-group]">
              <tr>
                <td colSpan={7} className="px-2 py-1.5 text-right font-bold">
                  Total de unidades
                </td>
                <td className="border border-gray-300 px-2 py-1.5 text-center text-sm font-bold">{orden.totalUnidades}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-6 text-[10px] text-gray-400 print:hidden">
          Generada con {BRAND.nombre} el {generada}
        </p>
      </article>
    </div>
  );
}
