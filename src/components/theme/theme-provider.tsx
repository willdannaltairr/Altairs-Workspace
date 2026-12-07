"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type Mode = "dark" | "light";

type ThemeState = {
  mode: Mode;
  taste: string;
  setMode: (mode: Mode) => void;
  toggleMode: () => void;
  setTaste: (taste: string) => void;
};

const ThemeContext = createContext<ThemeState | null>(null);

const MODE_KEY = "altair-mode";
const TASTE_KEY = "altair-taste";

function persist(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Mode privat bisa menolak localStorage; tema tetap berlaku untuk sesi ini.
  }
  document.cookie = `${key}=${value}; path=/; max-age=31536000; samesite=lax`;
}

export function ThemeProvider({
  initialMode = "dark",
  initialTaste = "noir",
  children,
}: {
  initialMode?: Mode;
  initialTaste?: string;
  children: React.ReactNode;
}) {
  const [mode, setModeState] = useState<Mode>(initialMode);
  const [taste, setTasteState] = useState<string>(initialTaste);

  // Preferensi awal datang dari cookie (server) agar tidak ada kedipan.
  // Perubahan ditulis ke cookie + localStorage oleh persist().
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    document.documentElement.dataset.taste = taste;
  }, [mode, taste]);

  const setMode = useCallback((next: Mode) => {
    setModeState(next);
    persist(MODE_KEY, next);
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((current) => {
      const next = current === "dark" ? "light" : "dark";
      persist(MODE_KEY, next);
      return next;
    });
  }, []);

  const setTaste = useCallback((next: string) => {
    setTasteState(next);
    persist(TASTE_KEY, next);
  }, []);

  const value = useMemo(
    () => ({ mode, taste, setMode, toggleMode, setTaste }),
    [mode, taste, setMode, toggleMode, setTaste],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme harus dipakai di dalam ThemeProvider");
  return context;
}
