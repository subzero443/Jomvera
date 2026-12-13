"use client";

export type JomveraTheme = "light" | "dark";

export const JOMVERA_THEME_STORAGE_KEY = "jomvera-theme";
export const JOMVERA_THEME_EVENT = "jomvera-theme-change";

export function readStoredTheme(): JomveraTheme {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(JOMVERA_THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") {
      return saved;
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function applyJomveraTheme(theme: JomveraTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute("content", theme === "dark" ? "#09090B" : "#FCBC0C");
  }

  try {
    window.localStorage.setItem(JOMVERA_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write errors
  }

  window.dispatchEvent(new CustomEvent(JOMVERA_THEME_EVENT, { detail: theme }));
}

export function toggleJomveraTheme(): JomveraTheme {
  const next: JomveraTheme = readStoredTheme() === "dark" ? "light" : "dark";
  applyJomveraTheme(next);
  return next;
}

export function subscribeJomveraTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const onCustom = () => callback();
  const onStorage = (event: StorageEvent) => {
    if (event.key === JOMVERA_THEME_STORAGE_KEY) {
      const next: JomveraTheme = event.newValue === "dark" ? "dark" : "light";
      const root = document.documentElement;
      if (next === "dark") {
        root.classList.add("dark");
        root.style.colorScheme = "dark";
      } else {
        root.classList.remove("dark");
        root.style.colorScheme = "light";
      }
      callback();
    }
  };

  window.addEventListener(JOMVERA_THEME_EVENT, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(JOMVERA_THEME_EVENT, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}
