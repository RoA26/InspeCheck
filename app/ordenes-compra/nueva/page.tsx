"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ClipboardList, FilePlus2, Save } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import {
  BuscadorPiezas, ROLES_GESTION, TablaLineas, agregarPieza, lineasParaGuardar, lineasValidas, type LineaEditable,
} from "@/app/components/ordenes/Lineas";
import { CATALOGO_CLIENTE_PREDETERMINADO } from "@/lib/codigos";
import { fechaCorta, type JornadaConFallas, type LineaSugerida } from "@/lib/ordenes-tipos";

type Catalogo = { id: number; nombre: string; tipo: string; activo: boolean };
type Ubicacion = { id: number; nombre: string };
type Origen = { tipo: "jornada"; jornada: JornadaConFallas } | { tipo: "vacia" } | null;

export default function NuevaOrdenPage() {
  return (
    <Suspense fallback={<p className="text-sm text-gray-400">Cargando…</p>}>
      <NuevaOrden />
    </Suspense>
  );
}

function NuevaOrden() {
  const router = useRouter();
  const jornadaInicial = Number(useSearchParams().get("jornada")) || null;
  const role = useAuthStore((s) => s.role);

  const [jornadas, setJornadas] = useState<JornadaConFallas[]>([]);
  const [catalogos, setCatalogos] = useState<Catalogo[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [origen, setOrigen] = useState<Origen>(null);
  const [catalogoId, setCatalogoId] = useState<number | null>(null);
  const [ubicacionId, setUbicacionId] = useState("");
  const [observacion, setObservacion] = useState("");
  const [lineas, setLineas] = useState<LineaEditable[]>([]);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  // Ajustes hechos sobre la sugerencia: se conservan si se cambia de catálogo
  const ajustes = useRef(new Map<number, { cantidad: number; observacion: string } | null>());

  useEffect(() => {
    Promise.all([
      fetch("/api/ordenes-compra/sugerencia").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/catalogos-codigos?activos=1").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/ubicaciones").then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([js, cats, ubs]: [JornadaConFallas[], Catalogo[], Ubicacion[]]) => {
        setJornadas(js);
        setCatalogos(cats);
        setUbicaciones(ubs);
        const predeterminado =
          cats.find((c) => c.nombre === CATALOGO_CLIENTE_PREDETERMINADO) ?? cats.find((c) => c.tipo === "CLIENTE") ?? cats[0];
        setCatalogoId(predeterminado?.id ?? null);
        const j = js.find((x) => x.id === jornadaInicial);
        if (j) setOrigen({ tipo: "jornada", jornada: j });
      })
      .catch(() => setError("No se pudieron cargar los datos"))
      .finally(() => setCargando(false));
  }, [jornadaInicial]);

  // Líneas sugeridas desde la jornada (se vuelven a pedir al cambiar de catálogo para ver sus códigos)
  const jornadaId = origen?.tipo === "jornada" ? origen.jornada.id : null;
  useEffect(() => {
    if (!jornadaId || !catalogoId) return;
    let vigente = true;
    fetch(`/api/ordenes-compra/sugerencia?jornadaId=${jornadaId}&catalogoId=${catalogoId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { lineas: LineaSugerida[] }) => {
        if (!vigente) return;
        const sugeridas: LineaEditable[] = d.lineas.flatMap((l) => {
          const ajuste = ajustes.current.get(l.piezaId);
          if (ajuste === null) return [];
          return [{ ...l, cantidad: ajuste?.cantidad ?? l.cantidad, observacion: ajuste?.observacion ?? "" }];
        });
        // Las piezas agregadas a mano se conservan al final
        setLineas((previas) => [...sugeridas, ...previas.filter((p) => !d.lineas.some((l) => l.piezaId === p.piezaId))]);
      })
      .catch(() => vigente && setError("No se pudieron sugerir las piezas de la jornada"));
    return () => {
      vigente = false;
    };
  }, [jornadaId, catalogoId]);

  const cambiarLineas = (nuevas: LineaEditable[]) => {
    for (const l of lineas) if (!nuevas.some((n) => n.piezaId === l.piezaId)) ajustes.current.set(l.piezaId, null);
    for (const n of nuevas) ajustes.current.set(n.piezaId, { cantidad: n.cantidad, observacion: n.observacion });
    setLineas(nuevas);
  };

  const elegirOrigen = (o: Origen) => {
    ajustes.current.clear();
    setLineas([]);
    setError("");
    setOrigen(o);
  };

  const crear = async () => {
    if (!catalogoId) return setError("Primero crea un catálogo de códigos de cliente");
    if (!lineasValidas(lineas)) return setError("Revisa las cantidades: deben ser enteros mayores que cero");
    setGuardando(true);
    setError("");
    const res = await fetch("/api/ordenes-compra", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        catalogoClienteId: catalogoId,
        jornadaId,
        ubicacionId: origen?.tipo === "jornada" ? origen.jornada.ubicacion.id : ubicacionId || null,
        observacion,
        lineas: lineasParaGuardar(lineas),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setGuardando(false);
      return setError(data.message || "No se pudo crear la orden");
    }
    router.push(`/ordenes-compra/${data.id}`);
  };

  if (role && !ROLES_GESTION.includes(role)) {
    return <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Tu rol solo permite ver las órdenes de compra.</p>;
  }

  const catalogo = catalogos.find((c) => c.id === catalogoId);

  return (
    <div className="space-y-6 pb-16 max-w-6xl">
      <div className="flex flex-col gap-1">
        <Link href="/ordenes-compra" className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 w-fit">
          <ArrowLeft size={15} />
          Órdenes de compra
        </Link>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Nueva orden de compra</h1>
      </div>

      {cargando ? (
        <p className="text-sm text-gray-400">Cargando…</p>
      ) : catalogos.length === 0 ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Para crear órdenes hace falta un catálogo de códigos de cliente activo. Un administrador lo crea en Configuración → Códigos de piezas.
        </p>
      ) : (
        <>
          {/* Origen */}
          <div className="grid gap-3 md:grid-cols-2">
            <div
              className={`rounded-2xl border bg-white p-4 shadow-sm ${origen?.tipo === "jornada" ? "border-brand-400 ring-2 ring-brand-500/15" : "border-gray-200"}`}
            >
              <h2 className="flex items-center gap-2 font-bold text-gray-900">
                <ClipboardList size={18} className="text-brand-600" />
                Desde una jornada
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Una línea por pieza con falla; la cantidad es el número de equipos en que falló. Puedes ajustarla antes de guardar.
              </p>
              {jornadas.length === 0 ? (
                <p className="mt-3 text-sm text-gray-400">No hay jornadas con piezas en falla.</p>
              ) : (
                <ul className="mt-3 max-h-56 overflow-y-auto space-y-1.5">
                  {jornadas.map((j) => {
                    const elegida = origen?.tipo === "jornada" && origen.jornada.id === j.id;
                    return (
                      <li key={j.id}>
                        <button
                          onClick={() => elegirOrigen({ tipo: "jornada", jornada: j })}
                          className={`w-full rounded-xl border px-3 py-2 text-left text-sm ${
                            elegida ? "border-brand-500 bg-brand-50" : "border-gray-200 hover:border-brand-300"
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-gray-800">
                              Jornada #{j.id} · {fechaCorta(j.fecha)}
                            </span>
                            <span className="text-xs font-semibold text-red-700 tabular-nums">
                              {j.piezas} {j.piezas === 1 ? "pieza" : "piezas"} con falla
                            </span>
                          </span>
                          <span className="block text-xs text-gray-500">
                            {j.ubicacion.nombre} · {j.usuario}
                            {j.ordenes > 0 && <span className="text-amber-700"> · ya tiene {j.ordenes === 1 ? "1 orden" : `${j.ordenes} órdenes`}</span>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <button
              onClick={() => elegirOrigen({ tipo: "vacia" })}
              className={`rounded-2xl border bg-white p-4 text-left shadow-sm ${
                origen?.tipo === "vacia" ? "border-brand-400 ring-2 ring-brand-500/15" : "border-gray-200 hover:border-brand-300"
              }`}
            >
              <h2 className="flex items-center gap-2 font-bold text-gray-900">
                <FilePlus2 size={18} className="text-brand-600" />
                Orden vacía
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">Agrega las piezas a mano buscándolas por nombre, SKU Poliway o código del cliente.</p>
            </button>
          </div>

          {origen && (
            <section className="bg-white rounded-2xl border border-gray-200 shadow-sm">
              <div className="grid gap-3 border-b border-gray-100 p-4 md:grid-cols-3">
                <label className="text-xs font-semibold uppercase text-gray-500">
                  Códigos de cliente
                  <select
                    value={catalogoId ?? ""}
                    onChange={(e) => setCatalogoId(Number(e.target.value))}
                    className="mt-1 block w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm normal-case font-normal text-gray-800"
                  >
                    {catalogos.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold uppercase text-gray-500">
                  Ubicación
                  {origen.tipo === "jornada" ? (
                    <span className="mt-1 block px-3 py-2 rounded-xl border border-gray-100 bg-gray-50 text-sm normal-case font-normal text-gray-800">
                      {origen.jornada.ubicacion.nombre}
                    </span>
                  ) : (
                    <select
                      value={ubicacionId}
                      onChange={(e) => setUbicacionId(e.target.value)}
                      className="mt-1 block w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm normal-case font-normal text-gray-800"
                    >
                      <option value="">Sin ubicación</option>
                      {ubicaciones.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.nombre}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
                <label className="text-xs font-semibold uppercase text-gray-500">
                  Observación
                  <input
                    value={observacion}
                    onChange={(e) => setObservacion(e.target.value)}
                    maxLength={1000}
                    placeholder="Opcional"
                    className="mt-1 block w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm normal-case font-normal text-gray-800"
                  />
                </label>
              </div>
              <div className="p-4">
                <BuscadorPiezas catalogoId={catalogoId} onElegir={(p) => cambiarLineas(agregarPieza(lineas, p))} />
              </div>
              <TablaLineas lineas={lineas} catalogo={catalogo?.nombre ?? ""} editable onCambiar={cambiarLineas} conEquipos />
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-gray-100 p-4">
                <p className="text-xs text-gray-500">Se guarda como borrador: podrás seguir editándola y luego emitirla.</p>
                <button
                  onClick={() => void crear()}
                  disabled={guardando}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold rounded-xl shadow-sm disabled:opacity-60"
                >
                  <Save size={16} />
                  {guardando ? "Creando…" : "Crear borrador"}
                </button>
              </div>
            </section>
          )}

          {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}
        </>
      )}
    </div>
  );
}
