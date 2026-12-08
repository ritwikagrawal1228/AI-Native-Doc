// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { FeatureShowcase } from "./AuthFeatures";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test.each([true, false])("advances automatically only when motion is allowed (%s)", async (matches) => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches, addEventListener() {}, removeEventListener() {} }));
  const host = document.createElement("main");
  const root = createRoot(host);
  try {
    await act(() => root.render(createElement(FeatureShowcase)));
    expect(host.querySelector("h2")?.textContent).toBe("Write together.");
    await act(() => { vi.advanceTimersByTime(6000); });
    expect(host.querySelector("h2")?.textContent).toBe(matches ? "Discuss the details." : "Write together.");
    const last = host.querySelector<HTMLButtonElement>('[aria-label="Show feature: Choose who can edit."]');
    await act(() => last!.click());
    expect(host.querySelector("h2")?.textContent).toBe("Choose who can edit.");
  } finally {
    await act(() => root.unmount());
  }
});
