"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/authStore";

export default function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const setAuth = useAuthStore((state) => state.setAuth);
  const logout = useAuthStore((state) => state.logout);

  useEffect(() => {
    async function cargarUsuario() {
      try {
        const res = await fetch("/api/auth/me");

        if (!res.ok) {
          logout();
          return;
        }

        const data = await res.json();

        setAuth({
          id: data.id,
          user: data.user,
          role: data.role,
        });
      } catch {
        logout();
      }
    }

    cargarUsuario();
  }, [logout, setAuth]);

  return children;
}
