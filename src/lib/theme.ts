export type StoreThemeMode = "light" | "dark" | "system";

export const STORE_THEME_STORAGE_KEY = "vexiso_store_theme";

export function readStoredThemeMode(): StoreThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(STORE_THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") {
      return raw;
    }
  } catch {
    // ignore storage access errors
  }
  return "system";
}

export function writeStoredThemeMode(mode: StoreThemeMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORE_THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage access errors
  }
}

export function resolveEffectiveTheme(mode: StoreThemeMode): "light" | "dark" {
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

export function applyThemeModeToDocument(mode: StoreThemeMode): "light" | "dark" {
  const effective = resolveEffectiveTheme(mode);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.toggle("dark", effective === "dark");
    root.dataset.themeMode = mode;
    root.style.colorScheme = effective;
  }
  return effective;
}

export function subscribeToSystemThemeChange(
  callback: (prefersDark: boolean) => void
): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => {};
  }
  const mql = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = (event: MediaQueryListEvent) => callback(event.matches);
  if (typeof mql.addEventListener === "function") {
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }
  // Legacy Safari fallback
  mql.addListener(handler);
  return () => mql.removeListener(handler);
}
