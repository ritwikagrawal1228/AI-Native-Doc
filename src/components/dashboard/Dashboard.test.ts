// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { Dashboard } from "./Dashboard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

test("a failed document listing can be retried without reloading the page", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ error: "Documents unavailable" }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ owned: [], shared: [] }));
  vi.stubGlobal("fetch", fetch);
  const container = document.createElement("main");
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(Dashboard)));
    expect(container.textContent).toContain("Documents unavailable");
    const retry = Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent?.includes("Try again"));
    expect(retry).toBeDefined();
    await act(async () => retry!.click());
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Owned by me");
    expect(container.textContent).toContain("Shared with me");
    expect(container.textContent).not.toContain("Documents unavailable");
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
