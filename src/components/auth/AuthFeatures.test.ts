// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { DemoAccounts, FeatureShowcase } from "./AuthFeatures";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("the auth introduction shows the approved headline and static collaboration illustration", () => {
  const host = document.createElement("section");
  host.innerHTML = renderToStaticMarkup(createElement(FeatureShowcase));
  expect(host.querySelector("h1")?.textContent).toBe("Write together, on one page.");
  expect(host.querySelector("a")?.getAttribute("href")).toBe("/");
  expect(host.querySelector('svg[role="img"]')?.getAttribute("aria-label")).toBe(
    "A document page with two collaborators' cursors and a comment",
  );
  expect(host.querySelector("button")).toBeNull();
});

test("each named account copies its own email and the shared password copies separately", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const host = document.createElement("section");
  const root = createRoot(host);
  try {
    await act(() => root.render(createElement(DemoAccounts)));
    const buttons = Array.from(host.querySelectorAll("button"));
    expect(buttons).toHaveLength(4);
    for (const [index, name] of ["Alice Chen", "Bob Ortiz", "Carol Diaz"].entries()) {
      const email = name.split(" ")[0].toLowerCase() + "+clerk_test@example.com";
      expect(buttons[index].textContent).toContain(name);
      expect(buttons[index].getAttribute("aria-label")).toBe(`Copy ${email}`);
      await act(() => buttons[index].click());
      expect(write).toHaveBeenLastCalledWith(email);
    }
    expect(buttons[3].getAttribute("aria-label")).toBe("Copy demo password");
    await act(() => buttons[3].click());
    expect(write).toHaveBeenLastCalledWith("DocsDemo2026!");
  } finally {
    await act(() => root.unmount());
  }
});
