import { useState } from "react";

export type Theme = "dark" | "light";

const STORAGE_KEY = "theme";

/**
 * Dark is the default; light is remembered on this device.
 * A small script in index.html applies the saved choice before the first paint,
 * so this only has to read what's already on the page.
 */
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === "light" ? "light" : "dark",
  );

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be blocked. The theme still changes, just not for next time.
    }
    setTheme(next);
  };

  return [theme, toggle];
}
