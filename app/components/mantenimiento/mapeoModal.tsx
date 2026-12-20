import { useEffect, useState } from "react";
import { X, Search, CheckSquare, Square, Wrench, RefreshCw } from "lucide-react";

interface ChecklistItem {
  id: number;
  nombre: string;
  descripcion: string | null;
  critico: boolean;
}

interface Pieza {
  id: number;
  nombre: string;
  codigoParte: string;
  itemNumero: number | null;
  modelo: { nombre: string };
}

interface Mapping {
  itemId: number;
  piezaId: number;
}

interface MapeoModalProps {
  onClose: () => void;
}

export default function MapeoModal({ onClose }: MapeoModalProps) {
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [piezas, setPiezas] = useState<Pieza[]>([]);
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [searchPiezas, setSearchPiezas] = useState("");
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [itemsRes, piezasRes, mappingsRes] = await Promise.all([
        fetch("/api/checklist-items"),
        fetch("/api/piezas"),
        fetch("/api/checklist-items/piezas"),
      ]);

      if (itemsRes.ok && piezasRes.ok && mappingsRes.ok) {
        const itemsData = await itemsRes.json();
        const piezasData = await piezasRes.json();
        const mappingsData = await mappingsRes.json();

        setItems(itemsData);
        setPiezas(piezasData);
        setMappings(mappingsData);

        if (itemsData.length > 0) {
          setSelectedItemId(itemsData[0].id);
        }
      }
    } catch (e) {
      console.error("Error al cargar datos de mapeo:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargarDatos();
  }, []);

  const selectedItem = items.find((it) => it.id === selectedItemId);

  // Obtener piezas mapeadas al ítem actual
  const piezasMapeadasActivas = mappings
    .filter((m) => m.itemId === selectedItemId)
    .map((m) => m.piezaId);

  const togglePieza = (piezaId: number) => {
    if (piezasMapeadasActivas.includes(piezaId)) {
      setMappings(mappings.filter((m) => !(m.itemId === selectedItemId && m.piezaId === piezaId)));
    } else {
      setMappings([...mappings, { itemId: selectedItemId!, piezaId }]);
    }
  };

  const handleGuardar = async () => {
    if (!selectedItemId) return;
    setSaving(true);
    setSuccessMsg("");
    try {
      const res = await fetch("/api/checklist-items/piezas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: selectedItemId,
          piezaIds: piezasMapeadasActivas,
        }),
      });

      if (res.ok) {
        setSuccessMsg("Mapeo guardado exitosamente.");
        setTimeout(() => setSuccessMsg(""), 3000);
      } else {
        alert("Error al guardar el mapeo.");
      }
    } catch (e) {
      console.error(e);
      alert("Error al conectar con el servidor.");
    } finally {
      setSaving(false);
    }
  };

  const filteredPiezas = piezas.filter(
    (p) =>
      p.nombre.toLowerCase().includes(searchPiezas.toLowerCase()) ||
      p.codigoParte.toLowerCase().includes(searchPiezas.toLowerCase()) ||
      p.modelo.nombre.toLowerCase().includes(searchPiezas.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onClose} />
      
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-5xl h-[85vh] overflow-hidden flex flex-col z-10 border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
          <div>
            <h2 className="text-lg font-black text-slate-800 tracking-tight">
              Mapeo de Fallas de Inspección a Piezas de Repuesto
            </h2>
            <p className="text-xs text-slate-400 font-semibold mt-0.5">
              Asocia qué repuestos físicos del catálogo deben marcarse en Crítico si falla un ítem del checklist.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-all border border-transparent hover:border-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
            <RefreshCw className="animate-spin text-brand-500 mb-2" size={32} />
            <p className="text-sm font-bold">Cargando relaciones de componentes...</p>
          </div>
        ) : (
          <div className="flex-1 flex overflow-hidden">
            {/* Lado Izquierdo: Ítems del Checklist */}
            <div className="w-1/3 border-r-2 border-slate-200 flex flex-col overflow-y-auto bg-slate-50/50 p-4 divide-y divide-slate-200">
              <span className="text-[10px] font-bold text-slate-550 uppercase tracking-wider mb-2 block">
                Ítems de Checklist Daily
              </span>
              <div className="space-y-1.5 pt-2">
                {items.map((it) => (
                  <button
                    key={it.id}
                    onClick={() => setSelectedItemId(it.id)}
                    className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer flex flex-col gap-0.5 border ${
                      selectedItemId === it.id
                        ? "bg-brand-600 text-white border-brand-600 shadow-md shadow-brand-100"
                        : "bg-white text-slate-700 border-slate-250 hover:bg-slate-100/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-black tracking-tight leading-relaxed truncate max-w-[90%]">
                        {it.nombre}
                      </span>
                      {it.critico && (
                        <span className={`text-[8px] font-extrabold uppercase px-1 rounded shrink-0 ${
                          selectedItemId === it.id ? "bg-white/20 text-white" : "bg-rose-100 text-rose-700"
                        }`}>
                          Crítico
                        </span>
                      )}
                    </div>
                    <span className={`text-[10px] truncate max-w-full font-medium ${
                      selectedItemId === it.id ? "text-brand-100" : "text-slate-400"
                    }`}>
                      {it.descripcion || "Sin descripción"}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Lado Derecho: Asignar Piezas del Catálogo */}
            <div className="w-2/3 flex flex-col overflow-hidden p-6 space-y-4">
              {selectedItem ? (
                <>

                  {/* Buscador de Piezas */}
                  <div className="relative shrink-0">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                      <Search size={14} />
                    </span>
                    <input
                      type="text"
                      value={searchPiezas}
                      onChange={(e) => setSearchPiezas(e.target.value)}
                      placeholder="Buscar piezas por nombre, código o modelo de equipo..."
                      className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-350 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold"
                    />
                  </div>

                  {/* Grid de Piezas */}
                  <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 pr-1">
                    {filteredPiezas.length === 0 ? (
                      <div className="col-span-2 flex flex-col items-center justify-center text-slate-400 py-12">
                        <Wrench size={32} className="text-slate-300 mb-2" />
                        <p className="text-sm font-bold">No se encontraron piezas en el catálogo</p>
                      </div>
                    ) : (
                      filteredPiezas.map((p) => {
                        const isMapped = piezasMapeadasActivas.includes(p.id);
                        return (
                          <div
                            key={p.id}
                            onClick={() => togglePieza(p.id)}
                            className={`p-3.5 border rounded-2xl flex items-center gap-3.5 cursor-pointer transition-all ${
                              isMapped
                                ? "bg-brand-50/30 border-brand-500 shadow-xs"
                                : "bg-white border-slate-250 hover:border-slate-350"
                            }`}
                          >
                            <div className={`shrink-0 ${isMapped ? "text-brand-600" : "text-slate-355"}`}>
                              {isMapped ? <CheckSquare size={20} /> : <Square size={20} />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                <span className={`text-sm font-black truncate block ${isMapped ? "text-brand-900" : "text-slate-800"}`}>
                                  {p.nombre}
                                </span>
                                <span className="bg-slate-100 text-slate-600 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded">
                                  {p.modelo.nombre}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-slate-450 mt-1 font-semibold">
                                <span>Cód: {p.codigoParte}</span>
                                {p.itemNumero && (
                                  <>
                                    <span>•</span>
                                    <span>Diagrama #{p.itemNumero}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Actions Footer */}
                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between shrink-0">
                    <div className="text-xs font-semibold text-emerald-600">
                      {successMsg && <span>✓ {successMsg}</span>}
                    </div>
                    <div className="flex gap-2.5">
                      <button
                        onClick={onClose}
                        className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold rounded-xl transition-all cursor-pointer h-10"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={handleGuardar}
                        disabled={saving}
                        className="px-6 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white text-sm font-extrabold rounded-xl transition-all cursor-pointer h-10 shadow-md shadow-brand-100"
                      >
                        {saving ? "Guardando..." : "Guardar Mapeo"}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-slate-400">
                  <p className="text-sm font-bold">Crea o selecciona un ítem del checklist para mapear.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
