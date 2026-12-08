export const themeStorageKey = "docs-theme";
export const themeModes = ["light", "dark", "sepia"] as const;
export type ThemeMode = (typeof themeModes)[number];

export function themeMode(value: string | null | undefined): ThemeMode {
  return value === "dark" || value === "sepia" ? value : "light";
}

// Runs in the HTML head before any page content can paint.
export const themeBootScript = `try{var mode=localStorage.getItem("${themeStorageKey}");if(mode==="dark"||mode==="sepia")document.documentElement.dataset.docsMode=mode}catch{}`;
