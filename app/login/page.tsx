"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { BRAND } from "@/lib/brand";

export default function LoginPage() {
  //Los datos para zustand
  const setAuth = useAuthStore((state) => state.setAuth);

  // Estados locales para el formulario
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("1234"); //Quitar contraseña por defecto en producción
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // Llamamos a nuestro API de login nativo
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Credenciales incorrectas");
      }
      // Enviar los datos a zustand
      setAuth({
        id: data.usuario.id,
        user: data.usuario.user,
        role: data.usuario.role,
      });

      // Detectamos si es un dispositivo móvil por User Agent o tamaño de pantalla
      const isMobile =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent,
        ) || window.innerWidth < 768;

      if (isMobile) {
        router.push("/movil/homeMovil"); // Aca se define la ruta si es un dispositivo móvil
      } else {
        router.push("/"); // Home por el momento
      }
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-white md:bg-gray-100 p-6 md:p-4">
      <div className="w-full max-w-sm rounded-none md:rounded-2xl bg-white p-0 md:p-8 shadow-none md:shadow-xl border-0 md:border md:border-gray-200 flex flex-col justify-center">
        {/* Cabecera / Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex text-white p-3 rounded-2xl shadow-md mb-3">
            <img
              src="/launchericon-512x512.png"
              alt="Logo"
              className="w-22 h-22 mx-auto"
            />
          </div>
          <h2 className="text-2xl font-bold text-gray-800">{BRAND.nombre}</h2>
          <p className="text-xs text-gray-400 mt-1.5 md:hidden">
            {BRAND.descripcion}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-xs border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Campo Usuario */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
              Usuario
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Ingresa usuario"
              disabled={loading}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-[16px] md:text-sm"
              required
            />
          </div>

          {/* Campo Contraseña */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide">
              Contraseña
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingresa contraseña"
              disabled={loading}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-[16px] md:text-sm"
              required
            />
          </div>

          {/* Botón de Ingreso */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow text-sm transition-colors disabled:bg-blue-400 cursor-pointer"
          >
            {loading ? "Cargando..." : "Ingresar"}
          </button>
        </form>
      </div>
    </div>
  );
}
