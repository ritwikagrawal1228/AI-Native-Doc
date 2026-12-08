import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "The request failed. Please try again.";
}

export function usePanelData<T>(path: string | null, pollMs?: number) {
  const [result, setResult] = useState<{ path: string; data?: T; error?: string }>();
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load(url: string) {
      try {
        const data = await api<T>(url, { signal: controller.signal, cache: "no-store" });
        if (!controller.signal.aborted) setResult({ path: url, data });
      } catch (cause) {
        if (!controller.signal.aborted) {
          setResult((old) => ({ path: url, data: old?.path === url ? old.data : undefined, error: errorMessage(cause) }));
        }
      } finally {
        if (pollMs && !controller.signal.aborted) timer = setTimeout(() => load(url), pollMs);
      }
    }
    void load(path);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [path, pollMs, revision]);

  return { ...(result?.path === path ? result : undefined), refresh };
}
