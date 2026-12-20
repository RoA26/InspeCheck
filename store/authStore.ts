import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type AuthStore = {
  id: number | null;
  user: string | null;
  role: string | null;

  setAuth: (auth: {
    id: number | null;
    user: string | null;
    role: string | null;
  }) => void;
  logout: () => void;
};

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      id: null,
      user: null,
      role: null,

      setAuth: ({ id, user, role }) => set({ id, user, role }),
      logout: () => set({ id: null, user: null, role: null }), 
      // Cambiado a "admin" para pruebas, cambiar a null en producción
    }),
    {
      name: "auth-store",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        id: state.id,
        user: state.user,
        role: state.role,
      }),
    },
  ),
);
