"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookMarked, Check, Download, FileUp, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Botones, Dialogo, DialogoConfirmar } from "@/app/components/jornada/Dialogos";
import { CodigoCliente, EtiquetaEstado } from "@/app/components/codigos/Codigo";
import { ImportarCodigos } from "@/app/components/codigos/ImportarCodigos";
import {
  ESTADOS_CODIGO, ETIQUETA_ESTADO, ETIQUETA_TIPO, TIPOS_CATALOGO, normalizar,
  type EstadoCodigo, type TipoCatalogo,
} from "@/lib/codigos";

import TablaDesplazable from "@/app/components/TablaDesplazable";
type Catalogo = {
  id: number;
  nombre: string;
  tipo: TipoCatalogo;
  descripcion: string | null;
  activo: boolean;
  _count: { codigos: number; ordenes: number };
  estados: Partial<Record<EstadoCodigo, number>>;
};

type CodigoFila = {
  id: number;
  piezaId: number;
  codigo: string;
  estado: EstadoCodigo;
  nota: string | null;
  pieza: {
    id: number;
    nombre: string;
    codigoParte: string;
    itemNumero: number | null;
    activo: boolean;
    modelo: { id: number; nombre: string };
  };
};

type FormCatalogo = { id: number | null; nombre: string; tipo: TipoCatalogo; descripcion: string; activo: boolean };
type FormCodigo = { piezaId: number; codigo: string; estado: EstadoCodigo; nota: string };

const inputClase =
  "w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all";
const labelClase = "block text-xs font-semibold text-gray-500 uppercase mb-1";

async function enviar(url: string, method: string, body?: unknown): Promise<string | null> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.ok) return null;
  const data = await res.json().catch(() => ({}));
  return data.message || "No se pudo guardar el cambio";
}

export default function CatalogosCodigosPage() {
  const [catalogos, setCatalogos] = useState<Catalogo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const recargar = () => setVersion((v) => v + 1);

  const [elegidoId, setElegidoId] = useState<number | null>(null);
  const [codigos, setCodigos] = useState<CodigoFila[]>([]);
  const [cargandoCodigos, setCargandoCodigos] = useState(false);

  const [form, setForm] = useState<FormCatalogo | null>(null);
  const [errorForm, setErrorForm] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [borrar, setBorrar] = useState<Catalogo | null>(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<EstadoCodigo | "">("");
  const [filtroModelo, setFiltroModelo] = useState("");
  const [editando, setEditando] = useState<FormCodigo | null>(null);
  const [quitar, setQuitar] = useState<CodigoFila | null>(null);
  const [importar, setImportar] = useState(false);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    let vigente = true;
    fetch("/api/catalogos-codigos")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((datos: Catalogo[]) => {
        if (!vigente) return;
        setCatalogos(datos);
        setError("");
        setElegidoId((actual) => (actual && datos.some((c) => c.id === actual) ? actual : (datos[0]?.id ?? null)));
      })
      .catch(() => vigente && setError("No se pudieron cargar los catálogos de códigos."))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [version]);

  useEffect(() => {
    if (elegidoId == null) return;
    let vigente = true;
    Promise.resolve()
      .then(() => vigente && setCargandoCodigos(true))
      .then(() => fetch(`/api/catalogos-codigos/${elegidoId}`))
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { codigos: CodigoFila[] }) => vigente && setCodigos(d.codigos))
      .catch(() => vigente && setError("No se pudieron cargar los códigos del catálogo."))
      .finally(() => vigente && setCargandoCodigos(false));
    return () => {
      vigente = false;
    };
  }, [elegidoId, version]);

  const elegido = catalogos.find((c) => c.id === elegidoId) ?? null;
  const modelos = useMemo(
    () => [...new Map(codigos.map((c) => [c.pieza.modelo.id, c.pieza.modelo.nombre])).entries()],
    [codigos],
  );
  const filtrados = useMemo(() => {
    const q = normalizar(busqueda);
    return codigos.filter(
      (c) =>
        (!filtroEstado || c.estado === filtroEstado) &&
        (!filtroModelo || String(c.pieza.modelo.id) === filtroModelo) &&
        (!q || normalizar(`${c.codigo} ${c.pieza.nombre} ${c.pieza.codigoParte} ${c.nota ?? ""}`).includes(q)),
    );
  }, [codigos, busqueda, filtroEstado, filtroModelo]);

  const guardarCatalogo = async () => {
    if (!form) return;
    setGuardando(true);
    const fallo = await enviar(form.id ? `/api/catalogos-codigos/${form.id}` : "/api/catalogos-codigos", form.id ? "PUT" : "POST", {
      nombre: form.nombre,
      tipo: form.tipo,
      descripcion: form.descripcion,
      activo: form.activo,
    });
    setGuardando(false);
    if (fallo) return setErrorForm(fallo);
    setForm(null);
    recargar();
  };

  const borrarCatalogo = async () => {
    if (!borrar) return;
    setGuardando(true);
    const fallo = await enviar(`/api/catalogos-codigos/${borrar.id}`, "DELETE");
    setGuardando(false);
    if (fallo) return setErrorForm(fallo);
    setBorrar(null);
    if (borrar.id === elegidoId) setElegidoId(null);
    recargar();
  };

  const guardarCodigo = async () => {
    if (!editando || !elegido) return;
    const fallo = await enviar(`/api/piezas/${editando.piezaId}/codigos`, "PUT", { catalogoId: elegido.id, ...editando });
    if (fallo) return setError(fallo);
    setEditando(null);
    recargar();
  };

  const quitarCodigo = async () => {
    if (!quitar || !elegido) return;
    setGuardando(true);
    const fallo = await enviar(`/api/piezas/${quitar.piezaId}/codigos?catalogoId=${elegido.id}`, "DELETE");
    setGuardando(false);
    if (fallo) return setError(fallo);
    setQuitar(null);
    recargar();
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Códigos de piezas</h1>
          <div className="flex items-center text-sm text-gray-500 flex-wrap">
            <span>Configuración</span>
            <span className="mx-2 text-gray-300">/</span>
            <span className="text-brand-700 font-medium">Catálogos de códigos</span>
          </div>
          <p className="text-sm text-gray-500 max-w-2xl">
            Códigos de las piezas en sistemas de clientes o proveedores. El SKU Poliway sigue en cada pieza; aquí van, por
            ejemplo, los códigos Martin con que compra Argos. Los códigos de cada pieza también se editan en su{" "}
            <Link href="/configuracion/tipos-equipo" className="text-brand-700 hover:underline">
              despiece
            </Link>
            .
          </p>
        </div>
        <button
          onClick={() => {
            setErrorForm("");
            setForm({ id: null, nombre: "", tipo: "CLIENTE", descripcion: "", activo: true });
          }}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-xl shadow-sm"
        >
          <Plus size={18} />
          Nuevo catálogo
        </button>
      </div>

      {aviso && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm text-brand-800">
          <span>{aviso}</span>
          <button onClick={() => setAviso("")} aria-label="Cerrar aviso" className="text-brand-700 hover:text-brand-900">
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Cerrar aviso" className="text-red-500 hover:text-red-700">
            <X size={16} />
          </button>
        </div>
      )}

      {cargando ? (
        <p className="text-sm text-gray-400">Cargando…</p>
      ) : catalogos.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white px-6 py-12 text-center">
          <BookMarked size={30} className="mx-auto text-brand-600" />
          <p className="mt-3 font-semibold text-gray-800">Aún no hay catálogos de códigos</p>
          <p className="mt-1 text-sm text-gray-500">Crea, por ejemplo, «Argos (Martin)» y luego importa sus códigos desde Excel.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-4 items-start">
          {/* Catálogos */}
          <ul className="space-y-2">
            {catalogos.map((c) => {
              const activo = c.id === elegidoId;
              return (
                <li key={c.id}>
                  <div
                    className={`rounded-2xl border bg-white p-3 shadow-sm transition-colors ${
                      activo ? "border-brand-400 ring-2 ring-brand-500/15" : "border-gray-200 hover:border-brand-200"
                    } ${c.activo ? "" : "opacity-60"}`}
                  >
                    <button onClick={() => setElegidoId(c.id)} className="w-full text-left">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-gray-900 truncate">{c.nombre}</span>
                        <span className="shrink-0 rounded-full bg-graphite-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                          {ETIQUETA_TIPO[c.tipo]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-gray-500 tabular-nums">
                        {c._count.codigos} {c._count.codigos === 1 ? "código" : "códigos"}
                        {!c.activo && " · inactivo"}
                      </p>
                      {c._count.codigos > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {ESTADOS_CODIGO.filter((e) => c.estados[e]).map((e) => (
                            <span key={e} className="inline-flex items-center gap-1">
                              <EtiquetaEstado estado={e} compacta />
                              <span className="text-[11px] tabular-nums text-gray-500">{c.estados[e]}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                    <div className="mt-2 flex justify-end gap-1">
                      <button
                        onClick={() => {
                          setErrorForm("");
                          setForm({ id: c.id, nombre: c.nombre, tipo: c.tipo, descripcion: c.descripcion ?? "", activo: c.activo });
                        }}
                        className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"
                        aria-label={`Editar ${c.nombre}`}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => {
                          setErrorForm("");
                          setBorrar(c);
                        }}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                        aria-label={`Borrar ${c.nombre}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Códigos del catálogo elegido */}
          {elegido && (
            <section className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 border-b border-gray-100">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-gray-900">{elegido.nombre}</h2>
                  {elegido.descripcion && <p className="text-sm text-gray-500">{elegido.descripcion}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      window.location.href = "/api/catalogos-codigos/plantilla";
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                    title="Excel vacío con los encabezados, para cargar códigos de otro cliente"
                  >
                    <Download size={15} />
                    Plantilla
                  </button>
                  <button
                    onClick={() => {
                      setAviso("");
                      setImportar(true);
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-graphite-900 px-3 py-2 text-sm font-semibold text-white hover:bg-graphite-800"
                  >
                    <FileUp size={15} />
                    Importar códigos
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-gray-100 bg-gray-50/60">
                <div className="relative flex-1 min-w-48">
                  <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar por código, pieza o SKU"
                    className="w-full pl-8 pr-2 py-1.5 text-sm rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                  />
                </div>
                <select
                  value={filtroModelo}
                  onChange={(e) => setFiltroModelo(e.target.value)}
                  aria-label="Filtrar por modelo"
                  className="px-2 py-1.5 text-sm rounded-lg border border-gray-200 bg-white"
                >
                  <option value="">Todos los modelos</option>
                  {modelos.map(([id, nombre]) => (
                    <option key={id} value={id}>
                      {nombre}
                    </option>
                  ))}
                </select>
                <div className="flex gap-1" role="group" aria-label="Filtrar por estado">
                  {(["", ...ESTADOS_CODIGO] as const).map((e) => (
                    <button
                      key={e || "todos"}
                      onClick={() => setFiltroEstado(e)}
                      aria-pressed={filtroEstado === e}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        filtroEstado === e
                          ? "bg-graphite-900 border-graphite-900 text-white"
                          : "bg-white border-gray-200 text-gray-600 hover:border-brand-300"
                      }`}
                    >
                      {e ? ETIQUETA_ESTADO[e] : "Todos"}
                    </button>
                  ))}
                </div>
              </div>

              {cargandoCodigos && codigos.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-gray-400">Cargando…</p>
              ) : codigos.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-gray-500">
                  Este catálogo aún no tiene códigos. Impórtalos desde Excel o agrégalos en el despiece de cada modelo.
                </p>
              ) : (
                <TablaDesplazable>
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
                      <tr>
                        <th className="px-4 py-2 text-left font-semibold">Modelo</th>
                        <th className="px-2 py-2 text-right font-semibold">N.º</th>
                        <th className="px-3 py-2 text-left font-semibold">Pieza</th>
                        <th className="px-3 py-2 text-left font-semibold">SKU Poliway</th>
                        <th className="px-3 py-2 text-left font-semibold">Código</th>
                        <th className="px-3 py-2 text-left font-semibold">Estado</th>
                        <th className="px-3 py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filtrados.map((c) =>
                        editando?.piezaId === c.piezaId ? (
                          <tr key={c.id} className="bg-brand-50/50">
                            <td className="px-4 py-2 text-gray-600">{c.pieza.modelo.nombre}</td>
                            <td className="px-2 py-2 text-right tabular-nums text-gray-500">{c.pieza.itemNumero ?? "—"}</td>
                            <td className="px-3 py-2 font-medium text-gray-800">{c.pieza.nombre}</td>
                            <td className="px-3 py-2 font-mono text-xs text-gray-500 whitespace-nowrap">{c.pieza.codigoParte}</td>
                            <td className="px-3 py-2" colSpan={2}>
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  autoFocus
                                  value={editando.codigo}
                                  onChange={(e) => setEditando({ ...editando, codigo: e.target.value })}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") void guardarCodigo();
                                    if (e.key === "Escape") setEditando(null);
                                  }}
                                  aria-label="Código"
                                  className="w-28 px-2 py-1 text-sm font-mono rounded-lg border border-gray-200 focus:outline-none focus:border-brand-500"
                                />
                                <select
                                  value={editando.estado}
                                  onChange={(e) => setEditando({ ...editando, estado: e.target.value as EstadoCodigo })}
                                  aria-label="Estado"
                                  className="px-2 py-1 text-sm rounded-lg border border-gray-200"
                                >
                                  {ESTADOS_CODIGO.map((e) => (
                                    <option key={e} value={e}>
                                      {ETIQUETA_ESTADO[e]}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  value={editando.nota}
                                  onChange={(e) => setEditando({ ...editando, nota: e.target.value })}
                                  placeholder="Nota"
                                  aria-label="Nota"
                                  className="flex-1 min-w-32 px-2 py-1 text-sm rounded-lg border border-gray-200 focus:outline-none focus:border-brand-500"
                                />
                              </div>
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-right">
                              <button onClick={() => void guardarCodigo()} className="p-1.5 rounded-lg text-brand-700 hover:bg-brand-100" aria-label="Guardar código">
                                <Check size={16} />
                              </button>
                              <button onClick={() => setEditando(null)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100" aria-label="Cancelar">
                                <X size={16} />
                              </button>
                            </td>
                          </tr>
                        ) : (
                          <tr key={c.id} className={c.pieza.activo ? "" : "opacity-50"}>
                            <td className="px-4 py-2 text-gray-600">{c.pieza.modelo.nombre}</td>
                            <td className="px-2 py-2 text-right tabular-nums text-gray-500">{c.pieza.itemNumero ?? "—"}</td>
                            <td className="px-3 py-2">
                              <span className="font-medium text-gray-800">{c.pieza.nombre}</span>
                              {c.nota && <span className="block text-xs text-gray-400 truncate max-w-72" title={c.nota}>{c.nota}</span>}
                            </td>
                            <td className="px-3 py-2 font-mono text-xs text-gray-500 whitespace-nowrap">{c.pieza.codigoParte}</td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <CodigoCliente codigo={c.codigo} />
                            </td>
                            <td className="px-3 py-2">
                              <EtiquetaEstado estado={c.estado} />
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-right">
                              <button
                                onClick={() => setEditando({ piezaId: c.piezaId, codigo: c.codigo, estado: c.estado, nota: c.nota ?? "" })}
                                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"
                                aria-label={`Editar el código de ${c.pieza.nombre}`}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                onClick={() => setQuitar(c)}
                                className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                                aria-label={`Quitar el código de ${c.pieza.nombre}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ),
                      )}
                      {filtrados.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-4 py-6 text-center text-sm text-gray-400">
                            Ningún código coincide con el filtro.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </TablaDesplazable>
              )}
            </section>
          )}
        </div>
      )}

      {form && (
        <Dialogo titulo={form.id ? "Editar catálogo" : "Nuevo catálogo"} onCerrar={() => setForm(null)} ocupado={guardando}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void guardarCatalogo();
            }}
            className="space-y-3"
          >
            <div>
              <label className={labelClase} htmlFor="cat-nombre">Nombre</label>
              <input
                id="cat-nombre"
                data-foco
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Argos (Martin)"
                maxLength={120}
                className={inputClase}
              />
            </div>
            <div>
              <span className={labelClase}>Tipo</span>
              <div className="grid grid-cols-2 gap-2">
                {TIPOS_CATALOGO.map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setForm({ ...form, tipo: t })}
                    aria-pressed={form.tipo === t}
                    className={`py-2 rounded-xl border text-sm font-semibold ${
                      form.tipo === t ? "border-brand-500 bg-brand-50 text-brand-800" : "border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {ETIQUETA_TIPO[t]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className={labelClase} htmlFor="cat-desc">Descripción</label>
              <textarea
                id="cat-desc"
                value={form.descripcion}
                onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                rows={2}
                maxLength={500}
                className={`${inputClase} resize-none`}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} className="accent-brand-600" />
              Activo (se puede elegir en órdenes nuevas)
            </label>
            {errorForm && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{errorForm}</p>}
            <Botones confirmar="Guardar" onConfirmar={() => void guardarCatalogo()} onCerrar={() => setForm(null)} ocupado={guardando} />
          </form>
        </Dialogo>
      )}

      {importar && elegido && (
        <ImportarCodigos
          catalogos={catalogos}
          catalogoInicial={elegido.id}
          onCerrar={() => setImportar(false)}
          onGuardado={(mensaje, catalogoId) => {
            setImportar(false);
            setAviso(mensaje);
            setElegidoId(catalogoId);
            recargar();
          }}
        />
      )}

      {borrar && (
        <DialogoConfirmar
          titulo="Borrar catálogo"
          mensaje={
            <p>
              Se borrará <strong>{borrar.nombre}</strong> con sus {borrar._count.codigos} códigos. Las piezas no se tocan. Si
              ya se usa en órdenes de compra no se podrá borrar: desactívalo en su lugar.
            </p>
          }
          confirmar="Borrar"
          peligro
          ocupado={guardando}
          error={errorForm}
          onConfirmar={() => void borrarCatalogo()}
          onCerrar={() => setBorrar(null)}
        />
      )}

      {quitar && (
        <DialogoConfirmar
          titulo="Quitar código"
          mensaje={
            <p>
              ¿Quitar el código <strong className="font-mono">{quitar.codigo}</strong> de «{quitar.pieza.nombre}» (
              {quitar.pieza.modelo.nombre}) en este catálogo?
            </p>
          }
          confirmar="Quitar"
          peligro
          ocupado={guardando}
          onConfirmar={() => void quitarCodigo()}
          onCerrar={() => setQuitar(null)}
        />
      )}
    </div>
  );
}
