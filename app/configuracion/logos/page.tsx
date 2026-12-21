"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { ChevronDown, ChevronUp, ImageUp, RefreshCw, Trash2, X } from "lucide-react";
import { DialogoConfirmar } from "@/app/components/jornada/Dialogos";
import { Logo as LogoApp } from "@/app/components/Logo";
import { BRAND } from "@/lib/brand";

type LogoFila = { id: number; nombre: string; orden: number; mime: string; ancho: number; alto: number; url: string };

const MAX_LOGOS = 3;
const MAX_BYTES = 2 * 1024 * 1024;

/** Mensaje de error si el archivo no sirve como logo (antes de subirlo). */
function revisarArchivo(f: File): string | null {
  const esPng = f.type === "image/png" || /\.png$/i.test(f.name);
  const esSvg = f.type === "image/svg+xml" || /\.svg$/i.test(f.name);
  if (!esPng && !esSvg) return "El logo debe ser PNG o SVG";
  if (f.size > MAX_BYTES) return "El logo no puede pasar de 2 MB";
  return null;
}

/** «logo_argos-2024.svg» → «logo argos 2024» */
const nombreDesdeArchivo = (f: File) =>
  f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 60);

async function mensajeDe(res: Response, porDefecto: string) {
  const data = await res.json().catch(() => null);
  return (data && typeof data.message === "string" && data.message) || porDefecto;
}

/** Posición del logo en el encabezado: el último a la derecha, los demás a la izquierda. */
function lado(indice: number, total: number) {
  return total > 1 && indice === total - 1 ? "derecha" : "izquierda";
}

export default function LogosPage() {
  const [logos, setLogos] = useState<LogoFila[]>([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState<number | "nuevo" | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [quitar, setQuitar] = useState<LogoFila | null>(null);
  const [errorQuitar, setErrorQuitar] = useState("");
  const [arrastrando, setArrastrando] = useState<number | "nuevo" | null>(null);
  const entradaNuevo = useRef<HTMLInputElement>(null);
  // Nombre guardado de cada logo, para saber si el campo cambió al salir de él
  const guardados = useRef(new Map<number, string>());

  const recibir = (ls: LogoFila[]) => {
    guardados.current = new Map(ls.map((l) => [l.id, l.nombre]));
    setLogos(ls);
  };

  const cargar = useCallback(async () => {
    try {
      const res = await fetch("/api/logos", { cache: "no-store" });
      if (!res.ok) throw new Error(await mensajeDe(res, "No se pudieron cargar los logos"));
      recibir(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron cargar los logos");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void cargar();
  }, [cargar]);

  const subir = async (archivo: File, logo?: LogoFila) => {
    setError("");
    setAviso("");
    const problema = revisarArchivo(archivo);
    if (problema) {
      setError(problema);
      return;
    }
    const form = new FormData();
    form.append("archivo", archivo);
    if (!logo) form.append("nombre", nombreDesdeArchivo(archivo));
    setOcupado(logo ? logo.id : "nuevo");
    try {
      const res = await fetch(logo ? `/api/logos/${logo.id}` : "/api/logos", {
        method: logo ? "PUT" : "POST",
        body: form,
      });
      if (!res.ok) throw new Error(await mensajeDe(res, "No se pudo guardar el logo"));
      await cargar();
      setAviso(logo ? `Logo «${logo.nombre}» cambiado` : "Logo agregado. Puedes cambiarle el nombre y el orden.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el logo");
    } finally {
      setOcupado(null);
    }
  };

  const renombrar = async (id: number, nombre: string) => {
    const anterior = guardados.current.get(id) ?? "";
    const limpio = nombre.trim();
    const restaurar = () => setLogos((ls) => ls.map((l) => (l.id === id ? { ...l, nombre: anterior } : l)));
    if (!limpio || limpio === anterior) {
      restaurar();
      return;
    }
    setError("");
    try {
      const res = await fetch(`/api/logos/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: limpio }),
      });
      if (!res.ok) throw new Error(await mensajeDe(res, "No se pudo cambiar el nombre"));
      const actualizado: LogoFila = await res.json();
      guardados.current.set(id, actualizado.nombre);
      setLogos((ls) => ls.map((l) => (l.id === id ? actualizado : l)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cambiar el nombre");
      restaurar();
    }
  };

  const mover = async (indice: number, paso: -1 | 1) => {
    const destino = indice + paso;
    if (destino < 0 || destino >= logos.length) return;
    const nuevos = [...logos];
    [nuevos[indice], nuevos[destino]] = [nuevos[destino], nuevos[indice]];
    setLogos(nuevos);
    setError("");
    try {
      const res = await fetch("/api/logos/orden", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: nuevos.map((l) => l.id) }),
      });
      if (!res.ok) throw new Error(await mensajeDe(res, "No se pudo guardar el orden"));
      recibir(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el orden");
      void cargar();
    }
  };

  const confirmarQuitar = async () => {
    if (!quitar) return;
    setOcupado(quitar.id);
    setErrorQuitar("");
    try {
      const res = await fetch(`/api/logos/${quitar.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await mensajeDe(res, "No se pudo quitar el logo"));
      setAviso(`Logo «${quitar.nombre}» quitado`);
      setQuitar(null);
      await cargar();
    } catch (e) {
      setErrorQuitar(e instanceof Error ? e.message : "No se pudo quitar el logo");
    } finally {
      setOcupado(null);
    }
  };

  // Arrastrar y soltar: sobre la zona nueva agrega, sobre un logo lo cambia
  const alArrastrar = (destino: number | "nuevo") => (e: DragEvent) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setArrastrando(destino);
  };
  const alSoltar = (logo?: LogoFila) => (e: DragEvent) => {
    e.preventDefault();
    setArrastrando(null);
    const archivo = e.dataTransfer.files?.[0];
    if (archivo) void subir(archivo, logo);
  };

  const quedan = MAX_LOGOS - logos.length;

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Logo de la empresa</h1>
        <div className="flex items-center text-sm text-gray-500 flex-wrap">
          <span>Configuración</span>
          <span className="mx-2 text-gray-300">/</span>
          <span className="text-brand-700 font-medium">Logo de la empresa</span>
        </div>
        <p className="text-sm text-gray-500 max-w-2xl">
          Hasta {MAX_LOGOS} logos, por ejemplo la empresa, el proveedor y el cliente. Salen en el encabezado de las fichas
          PDF, de los Excel y PDF de jornada y de las órdenes de compra: el último a la derecha y los demás a la izquierda,
          en este orden.
        </p>
      </div>

      {aviso && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm text-brand-800" role="status">
          <span>{aviso}</span>
          <button onClick={() => setAviso("")} aria-label="Cerrar aviso" className="text-brand-700 hover:text-brand-900">
            <X size={16} />
          </button>
        </div>
      )}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700" role="alert">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Cerrar aviso" className="text-red-500 hover:text-red-700">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
        {/* Logos y zona para agregar */}
        <div className="space-y-3">
          {cargando ? (
            <p className="text-sm text-gray-400">Cargando…</p>
          ) : (
            <ul className="space-y-3">
              {logos.map((logo, i) => (
                <li
                  key={logo.id}
                  onDragOver={alArrastrar(logo.id)}
                  onDragLeave={() => setArrastrando(null)}
                  onDrop={alSoltar(logo)}
                  className={`rounded-2xl border bg-white p-4 shadow-sm transition-colors ${
                    arrastrando === logo.id ? "border-brand-500 ring-2 ring-brand-200" : "border-gray-200"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
                    <div className="relative flex h-24 w-full sm:w-48 shrink-0 items-center justify-center rounded-xl border border-gray-100 bg-[repeating-conic-gradient(#f4f5f6_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element -- imagen servida por la API, con caché versionada */}
                      <img src={logo.url} alt={logo.nombre} className="max-h-full max-w-full object-contain" />
                      {ocupado === logo.id && (
                        <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/70 text-xs font-medium text-gray-600">
                          Guardando…
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-graphite-900 px-2 text-xs font-semibold text-white">
                          {i + 1}
                        </span>
                        <label className="sr-only" htmlFor={`nombre-${logo.id}`}>
                          Nombre del logo
                        </label>
                        <input
                          id={`nombre-${logo.id}`}
                          value={logo.nombre}
                          maxLength={60}
                          onChange={(e) =>
                            setLogos((ls) => ls.map((l) => (l.id === logo.id ? { ...l, nombre: e.target.value } : l)))
                          }
                          onBlur={(e) => void renombrar(logo.id, e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                          className="min-w-0 flex-1 rounded-lg border border-transparent px-2 py-1 text-sm font-semibold text-gray-900 hover:border-gray-200 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                        />
                      </div>
                      <p className="text-xs text-gray-500">
                        Va a la {lado(i, logos.length)} · {logo.mime === "image/svg+xml" ? "SVG" : "PNG"} · {logo.ancho}×
                        {logo.alto} px
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 focus-within:ring-2 focus-within:ring-brand-200 ${
                            ocupado !== null ? "pointer-events-none opacity-60" : ""
                          }`}
                        >
                          <RefreshCw size={14} />
                          Cambiar logo
                          <input
                            type="file"
                            accept="image/png,image/svg+xml,.png,.svg"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              if (f) void subir(f, logo);
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setErrorQuitar("");
                            setQuitar(logo);
                          }}
                          disabled={ocupado !== null}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                        >
                          <Trash2 size={14} />
                          Quitar logo
                        </button>
                        <span className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void mover(i, -1)}
                            disabled={i === 0 || ocupado !== null}
                            aria-label={`Subir ${logo.nombre}`}
                            className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                          >
                            <ChevronUp size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void mover(i, 1)}
                            disabled={i === logos.length - 1 || ocupado !== null}
                            aria-label={`Bajar ${logo.nombre}`}
                            className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                          >
                            <ChevronDown size={16} />
                          </button>
                        </span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {!cargando && quedan > 0 && (
            <button
              type="button"
              onClick={() => entradaNuevo.current?.click()}
              onDragOver={alArrastrar("nuevo")}
              onDragLeave={() => setArrastrando(null)}
              onDrop={alSoltar()}
              disabled={ocupado !== null}
              className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors disabled:opacity-60 ${
                arrastrando === "nuevo"
                  ? "border-brand-500 bg-brand-50"
                  : "border-gray-300 bg-white hover:border-brand-400 hover:bg-brand-50/40"
              }`}
            >
              <ImageUp size={30} className="text-brand-600" />
              <span className="font-semibold text-gray-800">
                {ocupado === "nuevo" ? "Subiendo…" : "Arrastra aquí el logo o haz clic para elegirlo"}
              </span>
              <span className="text-xs text-gray-500">
                PNG o SVG, hasta 2 MB · {quedan === MAX_LOGOS ? `hasta ${MAX_LOGOS} logos` : `puedes agregar ${quedan} más`}
              </span>
            </button>
          )}
          <input
            ref={entradaNuevo}
            type="file"
            accept="image/png,image/svg+xml,.png,.svg"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void subir(f);
            }}
          />
          {!cargando && quedan === 0 && (
            <p className="text-xs text-gray-500">Ya tienes {MAX_LOGOS} logos. Quita uno para agregar otro.</p>
          )}
        </div>

        {/* Vista previa */}
        <section className="lg:sticky lg:top-4 space-y-2" aria-label="Así se ve en un documento">
          <h2 className="text-sm font-semibold text-gray-700">Así se ve en un documento</h2>
          <VistaPrevia logos={logos} />
          <p className="text-xs text-gray-500">
            Aproximada: en todos los documentos los logos van en una franja arriba, antes del título, y el pie lleva la
            página, la fecha y «Generado con InspeCheck».
          </p>
        </section>
      </div>

      {quitar && (
        <DialogoConfirmar
          titulo="Quitar logo"
          mensaje={
            <p>
              ¿Quitar «{quitar.nombre}»? Deja de salir en los documentos nuevos; los que ya descargaste no cambian.
            </p>
          }
          confirmar="Quitar logo"
          peligro
          ocupado={ocupado === quitar.id}
          error={errorQuitar}
          onConfirmar={() => void confirmarQuitar()}
          onCerrar={() => setQuitar(null)}
        />
      )}
    </div>
  );
}

/** Hoja A4 en miniatura con el encabezado de logos, un contenido de relleno y el pie. */
function VistaPrevia({ logos }: { logos: LogoFila[] }) {
  const izquierda = logos.length > 1 ? logos.slice(0, -1) : logos;
  const derecha = logos.length > 1 ? logos.slice(-1) : [];
  const hoy = new Date().toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" });
  const img = (l: LogoFila) => (
    // eslint-disable-next-line @next/next/no-img-element -- imagen servida por la API
    <img key={l.id} src={l.url} alt={l.nombre} className="h-7 max-w-[30%] object-contain" />
  );
  return (
    <div className="mx-auto aspect-[210/297] w-full max-w-[380px] rounded-md border border-gray-200 bg-white p-[6%] shadow-md flex flex-col text-[8px] leading-tight text-gray-500">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {logos.length === 0 ? (
            <span className="rounded border border-dashed border-gray-300 px-2 py-1.5 text-gray-400">Sin logos</span>
          ) : (
            izquierda.map(img)
          )}
        </div>
        <div className="flex min-w-0 items-center justify-end gap-3">{derecha.map(img)}</div>
      </div>
      <div className="mt-2 border-t-2 border-brand-600" />
      <p className="mt-2 text-[11px] font-bold text-gray-900">Ficha técnica · Modelo DESTROY</p>
      <p className="text-[8px] text-gray-500">Cañón de aire</p>
      <div className="mt-2 grid grid-cols-2 gap-1">
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="h-3 rounded-sm bg-gray-100" />
        ))}
      </div>
      <div className="mt-2 flex-1 rounded-sm border border-gray-100 bg-gray-50" />
      <div className="mt-2 space-y-1">
        {[0, 1, 2].map((k) => (
          <div key={k} className="h-2 rounded-sm bg-gray-100" />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-gray-200 pt-1.5 text-[7px]">
        <span className="flex items-center gap-1">
          <LogoApp size={9} />
          Generado con {BRAND.nombre}
        </span>
        <span>Página 1 de 2 · {hoy}</span>
      </div>
    </div>
  );
}
