// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { Dashboard } from "./Dashboard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock("@/components/AppHeader", () => ({
  AppHeader: ({ search }: { search: ReactNode }) => search,
}));

const user = { id: "alice", name: "Alice Chen", email: "alice@example.com", color: "blue" };

test("a failed document listing can be retried without reloading the page", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json({ error: "Documents unavailable" }, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ owned: [], shared: [] }));
  vi.stubGlobal("fetch", fetch);
  const container = document.createElement("main");
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(Dashboard, { user })));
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

test("owned rows distinguish a private document, shared access and an unavailable share list", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const owned = ["private", "shared", "unavailable"].map((id) => ({
    id, title: id, ownerName: user.name, ownerId: user.id, updatedAt: Date.now(), role: "owner",
  }));
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url === "/api/docs") return Response.json({ owned, shared: [] });
    if (url === "/api/docs/private/shares") return Response.json({ shares: [] });
    if (url === "/api/docs/shared/shares") return Response.json({ shares: [{ userId: "bob" }] });
    return Response.json({ error: "Access denied" }, { status: 403 });
  }));
  const container = document.createElement("main");
  const root = createRoot(container);
  try {
    await act(async () => root.render(createElement(Dashboard, { user })));
    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toContain("Private");
    expect(rows[1].textContent).toContain("Shared with 1");
    expect(rows[2].textContent).toContain("Access unavailable");
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
