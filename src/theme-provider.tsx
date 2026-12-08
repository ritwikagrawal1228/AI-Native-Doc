"use client";

import { LinkProvider } from "@astryxdesign/core/Link";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Theme } from "@astryxdesign/core/theme";
import NextLink from "next/link";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { defaultThemeSlug, themes } from "./astryx-themes";
import { themeMode, themeModes, themeStorageKey, type ThemeMode } from "./themes/docs/preference";

const ModeContext = createContext<{ mode: ThemeMode; change: (mode: ThemeMode) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("light");

  const switchFrame = useRef(0);

  function applyMode(next: ThemeMode) {
    const root = document.documentElement;
    cancelAnimationFrame(switchFrame.current);
    root.setAttribute("data-switching-theme", "");
    root.dataset.docsMode = next;
    setMode(next);
    // Allow one paint with the new foregrounds and surfaces before restoring hover transitions.
    switchFrame.current = requestAnimationFrame(() => {
      switchFrame.current = requestAnimationFrame(() => root.removeAttribute("data-switching-theme"));
    });
  }

  useEffect(() => {
    setMode(themeMode(document.documentElement.dataset.docsMode));
    function sync(event: StorageEvent) {
      if (event.key === themeStorageKey || event.key === null) {
        applyMode(themeMode(event.newValue));
      }
    }
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("storage", sync);
      cancelAnimationFrame(switchFrame.current);
      document.documentElement.removeAttribute("data-switching-theme");
    };
  }, []);

  function change(next: ThemeMode) {
    applyMode(next);
    try {
      localStorage.setItem(themeStorageKey, next);
    } catch {
      // Browsers with storage disabled still apply the choice to this page.
    }
  }

  return (
    <ModeContext.Provider value={{ mode, change }}>
      <Theme mode={mode === "dark" ? "dark" : "light"} theme={themes[defaultThemeSlug]}>
        <LinkProvider component={NextLink}>{children}</LinkProvider>
      </Theme>
    </ModeContext.Provider>
  );
}

export function ThemeSwitcher() {
  const state = useContext(ModeContext);
  if (!state) throw new Error("ThemeSwitcher requires ThemeProvider");
  return (
    <SegmentedControl label="Color theme" size="sm" value={state.mode} onChange={value => state.change(themeMode(value))}>
      {themeModes.map(value => <SegmentedControlItem key={value} value={value} label={value[0].toUpperCase() + value.slice(1)} />)}
    </SegmentedControl>
  );
}
