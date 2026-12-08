"use client";

import { createContext, type ReactNode } from "react";

/** True under demo sign-in; set by the root layout, which alone can read the server env. */
export const LocalAuthContext = createContext(false);

export function LocalAuthProvider({ children }: { children: ReactNode }) {
  return <LocalAuthContext.Provider value={true}>{children}</LocalAuthContext.Provider>;
}
