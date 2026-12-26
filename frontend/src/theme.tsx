import { useEffect, useState, useSyncExternalStore } from "react";
import { Sun, Moon, Monitor } from "lucide-react";
export type Theme = "dark" | "light" | "system";
export function usePreference(key: string, initial: string) {
  const [value, set] = useState(() => {
    try {
      return localStorage.getItem(key) || initial;
    } catch {
      return initial;
    }
  });
  return [
    value,
    (next: string) => {
      set(next);
      try {
        localStorage.setItem(key, next);
      } catch {
        /* private browsing */
      }
    },
  ] as const;
}
const subscribe = (fn: () => void) => {
  window.addEventListener("arce-theme", fn);
  return () => window.removeEventListener("arce-theme", fn);
};
const read = () =>
  document.documentElement.dataset.theme === "light" ? "light" : "dark";
export function useTheme() {
  return useSyncExternalStore(subscribe, read);
}
export function applyTheme(value: Theme) {
  try {
    localStorage.setItem("arce-appearance", value);
  } catch {}
  document.documentElement.dataset.theme =
    value === "system"
      ? window.matchMedia?.("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : value;
  document.documentElement.dataset.preference = value;
  window.dispatchEvent(new Event("arce-theme"));
}
export function useAppearance() {
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: light)");
    const sync = () => {
      if (document.documentElement.dataset.preference === "system")
        applyTheme("system");
    };
    media?.addEventListener("change", sync);
    return () => media?.removeEventListener("change", sync);
  }, []);
}
export function ThemeButton() {
  const light = useTheme() === "light";
  const Icon = light ? Moon : Sun;
  return (
    <button
      className="icon"
      aria-label={light ? "Switch to dark" : "Switch to light"}
      title={light ? "Switch to dark" : "Switch to light"}
      onClick={() => applyTheme(light ? "dark" : "light")}
    >
      <Icon size={18} />
    </button>
  );
}
export function Appearance() {
  const theme = useTheme();
  return (
    <button onClick={() => applyTheme("system")}>
      <Monitor size={16} />
      Use system theme · {theme}
    </button>
  );
}
