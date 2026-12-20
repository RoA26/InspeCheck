"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import {
  User,
  UserPlus,
  Edit,
  Database,
  ShieldAlert,
  CheckCircle,
  RefreshCw,
  UserCheck,
  UserX,
  X,
  BellRing
} from "lucide-react";

type Usuario = {
  id: number;
  user: string;
  role: string;
  activo: boolean;
  enLinea: boolean;
  ultimaConexion: string | null;
};

export default function UsuarioConfigPage() {
  const router = useRouter();
  const authRole = useAuthStore((state) => state.role);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState<{ tipo: "success" | "error"; texto: string } | null>(null);

  // Estados de formularios
  const [mostrarModalCrear, setMostrarModalCrear] = useState(false);
  const [mostrarModalEditar, setMostrarModalEditar] = useState(false);

  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<Usuario | null>(null);

  // Formulario Crear
  const [newUser, setNewUser] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("usuario");

  // Formulario Editar
  const [editUser, setEditUser] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editRole, setEditRole] = useState("usuario");
  const [editActivo, setEditActivo] = useState(true);

  const cargarUsuarios = async () => {
    setCargando(true);
    setMensaje(null);
    try {
      const res = await fetch("/api/usuarios");
      if (!res.ok) throw new Error("No se pudo obtener el listado de usuarios.");
      const data = await res.json();
      setUsuarios(data || []);
    } catch (err: any) {
      setMensaje({ tipo: "error", texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (authRole && authRole !== "admin") {
      router.push("/");
      return;
    }
    void cargarUsuarios();
  }, [authRole, router]);

  const handleCrearUsuario = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensaje(null);
    try {
      const res = await fetch("/api/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: newUser, password: newPassword, role: newRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Error al crear el usuario.");

      setMensaje({ tipo: "success", texto: "Usuario creado exitosamente." });
      setMostrarModalCrear(false);
      setNewUser("");
      setNewPassword("");
      setNewRole("usuario");
      void cargarUsuarios();
    } catch (err: any) {
      setMensaje({ tipo: "error", texto: err.message });
    }
  };

  const abrirModalEditar = (u: Usuario) => {
    setUsuarioSeleccionado(u);
    setEditUser(u.user);
    setEditPassword("");
    setEditRole(u.role);
    setEditActivo(u.activo);
    setMostrarModalEditar(true);
  };

  const handleEditarUsuario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usuarioSeleccionado) return;
    setMensaje(null);
    try {
      const res = await fetch("/api/usuarios", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: usuarioSeleccionado.id,
          user: editUser,
          password: editPassword || undefined,
          role: editRole,
          activo: editActivo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Error al actualizar el usuario.");

      setMensaje({ tipo: "success", texto: "Usuario actualizado exitosamente." });
      setMostrarModalEditar(false);
      setUsuarioSeleccionado(null);
      void cargarUsuarios();
    } catch (err: any) {
      setMensaje({ tipo: "error", texto: err.message });
    }
  };

  if (authRole && authRole !== "admin") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] text-red-500 gap-2">
        <ShieldAlert size={40} />
        <p className="font-bold">Acceso Denegado. Solo administradores pueden ver esta sección.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 text-gray-900">
      
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <User className="text-brand-600" size={32} />
            Configuración de Usuarios
          </h1>
          <p className="text-base text-gray-500 mt-1">
            Administra los accesos, contraseñas y roles de los operadores e ingenieros del sistema.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/usuario/database")}
            className="flex items-center gap-1.5 px-4 py-2 border border-amber-200 bg-amber-50 hover:bg-amber-100/50 text-amber-800 rounded-xl text-sm font-semibold shadow-sm transition-all"
          >
            <Database size={14} className="text-amber-700" />
            <span>Base de Datos</span>
          </button>

          <button
            onClick={() => router.push("/usuario/alertas")}
            className="flex items-center gap-1.5 px-4 py-2 border border-brand-200 bg-brand-50 hover:bg-brand-100/50 text-brand-800 rounded-xl text-sm font-semibold shadow-sm transition-all"
          >
            <BellRing size={14} className="text-brand-700" />
            <span>Alertas Equipos</span>
          </button>

          <button
            onClick={cargarUsuarios}
            className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 bg-white hover:bg-gray-50 rounded-xl text-sm font-semibold shadow-sm transition-all"
          >
            <RefreshCw size={14} className={cargando ? "animate-spin" : ""} />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {mensaje && (
        <div
          className={`rounded-xl border p-4 text-base flex items-center gap-2 ${
            mensaje.tipo === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {mensaje.tipo === "success" ? <CheckCircle size={20} /> : <ShieldAlert size={20} />}
          <span className="font-semibold">{mensaje.texto}</span>
        </div>
      )}

      {/* PANEL DE CONTROL DE USUARIOS (Ancho Completo) */}
      <div className="bg-white rounded-2xl border border-gray-150 shadow-sm overflow-hidden p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="text-brand-600" size={22} />
            <h2 className="text-lg font-black">Listado de Usuarios</h2>
          </div>
          <button
            onClick={() => setMostrarModalCrear(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
          >
            <UserPlus size={14} />
            <span>Nuevo Usuario</span>
          </button>
        </div>

        <div className="overflow-x-auto border border-gray-100 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
                <th className="px-6 py-4">Usuario</th>
                <th className="px-6 py-4">Rol</th>
                <th className="px-6 py-4">Estado</th>
                <th className="px-6 py-4">Última Conexión</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 text-sm">
              {cargando ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-400 italic font-medium">
                    Cargando listado de usuarios...
                  </td>
                </tr>
              ) : usuarios.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-400 italic font-medium">
                    No se encontraron usuarios registrados.
                  </td>
                </tr>
              ) : (
                usuarios.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 font-bold text-gray-800 flex items-center gap-2.5">
                      <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${u.enLinea ? "bg-green-500 animate-pulse" : "bg-gray-300"}`} title={u.enLinea ? "En línea" : "Desconectado"} />
                      {u.user}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border uppercase ${
                        u.role === "admin"
                          ? "bg-red-50 border-red-200 text-red-700"
                          : u.role === "ingeniero"
                            ? "bg-amber-50 border-amber-200 text-amber-700"
                            : "bg-brand-50 border-brand-200 text-brand-700"
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold ${u.activo ? "text-green-600" : "text-red-500"}`}>
                        {u.activo ? (
                          <>
                            <UserCheck size={14} />
                            Activo
                          </>
                        ) : (
                          <>
                            <UserX size={14} />
                            Inactivo
                          </>
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-500">
                      {u.ultimaConexion ? new Date(u.ultimaConexion).toLocaleString() : "Nunca"}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => abrirModalEditar(u)}
                        className="p-1.5 hover:bg-brand-50 text-brand-600 rounded-lg transition-all inline-flex items-center gap-1 text-xs font-bold"
                        title="Editar usuario"
                      >
                        <Edit size={14} />
                        <span>Editar</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL CREAR USUARIO */}
      {mostrarModalCrear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMostrarModalCrear(false)} />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl flex flex-col z-10 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <UserPlus size={18} className="text-brand-600" />
                Registrar Nuevo Usuario
              </h3>
              <button onClick={() => setMostrarModalCrear(false)} className="p-1 text-gray-400 hover:bg-gray-100 rounded-full transition-all">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCrearUsuario} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Usuario</label>
                <input
                  type="text"
                  value={newUser}
                  onChange={(e) => setNewUser(e.target.value)}
                  placeholder="Ej: s.martinez"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm font-semibold text-gray-700"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Contraseña</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Ingrese contraseña"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm font-semibold text-gray-700"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Rol / Cargo</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm font-semibold text-gray-700"
                >
                  <option value="usuario">Operador / Usuario</option>
                  <option value="ingeniero">Ingeniero</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setMostrarModalCrear(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-600 bg-white hover:bg-gray-50 rounded-xl text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-md"
                >
                  Registrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDITAR USUARIO */}
      {mostrarModalEditar && usuarioSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMostrarModalEditar(false)} />
          <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl flex flex-col z-10 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
              <h3 className="text-base font-extrabold text-gray-900 flex items-center gap-2">
                <Edit size={18} className="text-brand-600" />
                Editar Usuario: {usuarioSeleccionado.user}
              </h3>
              <button onClick={() => setMostrarModalEditar(false)} className="p-1 text-gray-400 hover:bg-gray-100 rounded-full transition-all">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditarUsuario} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Usuario</label>
                <input
                  type="text"
                  value={editUser}
                  onChange={(e) => setEditUser(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm font-semibold text-gray-700"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
                  Contraseña <span className="text-[10px] text-gray-400 font-normal">(Dejar en blanco para no modificar)</span>
                </label>
                <input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Nueva contraseña opcional"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm font-semibold text-gray-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">Rol / Cargo</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm font-semibold text-gray-700"
                >
                  <option value="usuario">Operador / Usuario</option>
                  <option value="ingeniero">Ingeniero</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>

              <div className="flex items-center gap-2 py-1">
                <input
                  type="checkbox"
                  id="editActivo"
                  checked={editActivo}
                  onChange={(e) => setEditActivo(e.target.checked)}
                  className="w-4 h-4 text-brand-600 border-gray-300 rounded focus:ring-brand-500"
                />
                <label htmlFor="editActivo" className="text-sm font-bold text-gray-700 cursor-pointer">
                  Usuario Activo
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setMostrarModalEditar(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-600 bg-white hover:bg-gray-50 rounded-xl text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-md"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
