"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type AuthUser = {
  username: string;
};

type AuthState = {
  user: AuthUser | null;
  login: (username: string) => void;
  logout: () => void;
  isAuthenticated: () => boolean;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      login: (username) => set({ user: { username } }),
      logout: () => set({ user: null }),
      isAuthenticated: () => Boolean(get().user)
    }),
    {
      name: "vaudit-auth",
      version: 1
    }
  )
);

