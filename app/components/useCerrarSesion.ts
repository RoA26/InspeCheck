"use client";

import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";

/** Cierra la sesión en el servidor, borra el estado local y va al login. */
export function useCerrarSesion() {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  return async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        logout();
        router.push("/login");
        router.refresh();
      }
    } catch (error) {
      console.error("Error al intentar cerrar sesión:", error);
    }
  };
}
