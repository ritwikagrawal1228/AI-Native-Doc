// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { User, Version } from "@/lib/types";
import CommentsPanel from "./CommentsPanel";
import HistoryPanel from "./HistoryPanel";
import ShareDialog from "./ShareDialog";

let host: HTMLElement;
let root: ReturnType<typeof createRoot>;
let editor: Editor;
const user: User = { id: "u1", name: "Alice", email: "alice@example.com", color: "blue" };
const version: Version = {
  id: "v1", parentId: null, hash: "123456789abcdef", title: "Notes", message: "First draft",
  authorId: user.id, authorName: user.name, createdAt: 1730000000000, content: "<p>Earlier draft</p>",
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.body.appendChild(document.createElement("main"));
  root = createRoot(host);
  editor = new Editor({ extensions: [StarterKit], content: "<p>Current draft</p>" });
});
afterEach(async () => {
  await act(() => root.unmount());
  editor.destroy();
  host.remove();
  vi.unstubAllGlobals();
});

function button(label: string) {
  const node = [...host.querySelectorAll("button")].find((item) => item.textContent?.trim() === label);
  expect(node, label).toBeDefined();
  return node!;
}

test("captures the editor selection when starting a comment and keeps viewers read-only", async () => {
  const writes: unknown[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    if (init.method === "POST") writes.push(JSON.parse(String(init.body)));
    return Response.json({ threads: [] });
  }));
  editor.commands.setTextSelection({ from: 1, to: 8 });
  const props = { docId: "doc", user, editor };
  await act(() => root.render(createElement(CommentsPanel, { ...props, role: "commenter" })));
  expect(host.querySelector("textarea")).not.toBeNull();
  expect(host.textContent).toContain("“Current”");
  const input = host.querySelector("textarea")!;
  await act(() => {
    editor.commands.setTextSelection(1);
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, "Revise this");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(() => button("Comment on selection").click());
  expect(writes).toEqual([{ body: "Revise this", quote: "Current" }]);
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(input, "For everyone");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(() => button("General comment").click());
  expect(writes[1]).toEqual({ body: "For everyone", quote: null });

  await act(() => root.render(createElement(CommentsPanel, { ...props, role: "viewer" })));
  expect(host.textContent).toContain("No open comments");
  expect(host.querySelector("textarea, button")).toBeNull();
});

test("restore waits for persisted content before posting its new version", async () => {
  const writes: unknown[] = [];
  let reads = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith("/versions/v1")) return Response.json({ version });
    if (url.endsWith("/versions") && init.method === "POST") {
      writes.push(JSON.parse(String(init.body)));
      return Response.json({ version });
    }
    if (url.endsWith("/versions")) return Response.json({ versions: [version] });
    if (url === "/api/docs/doc") {
      reads++;
      return Response.json({ doc: { content: reads === 1 ? "<p>Current draft</p>" : version.content } });
    }
    throw new Error(`Unexpected URL ${url}`);
  }));
  await act(() => root.render(createElement(HistoryPanel, { docId: "doc", role: "editor", editor })));
  const row = host.querySelector<HTMLElement>('[aria-label="First draft"]') ?? host.querySelector<HTMLElement>("li button");
  expect(row).not.toBeNull();
  await act(() => row!.click());
  expect(host.querySelector("del")?.textContent).toContain("Earlier");
  expect(host.querySelector("ins")?.textContent).toContain("Current");
  await act(() => button("Restore this version").click());
  expect(editor.getHTML()).toBe("<p>Current draft</p>");
  await act(() => button("Confirm restore").click());
  expect(editor.getHTML()).toBe(version.content);
  expect(writes).toHaveLength(0);
  await act(() => vi.waitFor(() => expect(writes).toHaveLength(1)));
  expect(writes[0]).toEqual({ message: expect.stringMatching(/^Restored from /) });
});

test("shared viewers see the owner first and cannot change access", async () => {
  const share = { userId: "u2", name: "Bob", email: "bob@example.com", role: "viewer" };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("/shares") ?
    Response.json({ shares: [share] }) : Response.json({ doc: { ownerName: "Alice", ownerId: "u1" } })));
  await act(() => root.render(createElement(ShareDialog, { docId: "doc", role: "viewer", isOpen: true, onClose: () => {} })));
  const rows = [...document.querySelectorAll("dialog li")];
  expect(rows.map((row) => row.textContent)).toEqual([expect.stringContaining("Alice"), expect.stringContaining("Bob")]);
  expect(rows[0].textContent).toContain("Owner");
  expect(rows[1].textContent).toContain("View only");
  expect(document.querySelector("dialog input, dialog li button")).toBeNull();
});

test("an owner can find a person by email, share, then remove access", async () => {
  const person = { id: "u2", name: "Bob", email: "bob@example.com", color: "green" };
  let granted = false;
  const fetcher = vi.fn(async (url: string, init: RequestInit) => {
    if (url.startsWith("/api/users?")) return Response.json({ users: [person] });
    if (url.endsWith("/shares/u2") && init.method === "DELETE") {
      granted = false;
      return new Response(null, { status: 204 });
    }
    if (url.endsWith("/shares")) {
      if (init.method === "PUT") {
        expect(JSON.parse(String(init.body))).toEqual({ email: person.email, role: "viewer" });
        granted = true;
      }
      return Response.json({ shares: granted ? [{ ...person, userId: person.id, role: "viewer" }] : [] });
    }
    return Response.json({ doc: { ownerId: user.id, ownerName: user.name } });
  });
  vi.stubGlobal("fetch", fetcher);
  await act(() => root.render(createElement(ShareDialog, { docId: "doc", role: "owner", isOpen: true, onClose: () => {} })));
  const input = host.querySelector("input")!;
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, person.email);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(fetcher.mock.calls.some(([url]) => url === "/api/users?q=bob%40example.com")).toBe(true);
  const result = [...host.querySelectorAll("li")].find((node) => node.textContent?.includes(person.email));
  await act(() => result!.querySelector("button")!.click());
  await act(() => button("Share").click());
  expect(granted).toBe(true);
  await act(() => button("Remove").click());
  expect(granted).toBe(false);
  expect(host.textContent).toContain("Only the owner has access.");
});

test("an owner sees the role picker up front, sets general access and copies the link", async () => {
  const puts: unknown[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    if (url === "/api/docs/doc/link") {
      expect(init.method).toBe("PUT");
      const body = JSON.parse(String(init.body));
      puts.push(body);
      return Response.json({ linkAccess: body.access });
    }
    if (url.endsWith("/shares")) return Response.json({ shares: [] });
    return Response.json({ doc: { ownerId: user.id, ownerName: user.name, linkAccess: "none" } });
  }));
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  await act(() => root.render(createElement(ShareDialog, { docId: "doc", role: "owner", isOpen: true, onClose: () => {} })));
  const combo = (name: string) => [...document.querySelectorAll<HTMLElement>("dialog [role=combobox]")]
    .find((node) => node.getAttribute("aria-label")?.includes(name) || node.textContent?.includes(name));

  // No one searched yet, but the scope and the Share action are already visible.
  expect(combo("View only")).toBeDefined();
  expect(button("Share").getAttribute("aria-disabled")).toBe("true");

  const general = combo("Restricted (only people added)");
  expect(general).toBeDefined();
  await act(() => general!.click());
  const option = [...document.querySelectorAll<HTMLElement>("[role=option]")].find((node) => node.textContent?.includes("Anyone with the link can comment"));
  expect(option).toBeDefined();
  await act(() => option!.click());
  await act(() => vi.waitFor(() => expect(puts).toEqual([{ access: "commenter" }])));
  expect(combo("Anyone with the link can comment")).toBeDefined();

  await act(() => button("Copy link").click());
  expect(write).toHaveBeenCalledWith(`${window.location.origin}/docs/doc`);
  expect(button("Link copied")).toBeDefined();
});

test("non-owners see general access read-only and can still copy the link", async () => {
  const fetcher = vi.fn(async (url: string) => url.endsWith("/shares") ?
    Response.json({ shares: [] }) : Response.json({ doc: { ownerName: "Alice", ownerId: "u1", linkAccess: "viewer" } }));
  vi.stubGlobal("fetch", fetcher);
  await act(() => root.render(createElement(ShareDialog, { docId: "doc", role: "editor", isOpen: true, onClose: () => {} })));
  const general = [...document.querySelectorAll<HTMLElement>("dialog [role=combobox]")];
  expect(general).toHaveLength(1);
  expect(general[0].textContent).toContain("Anyone with the link can view");
  expect(general[0].getAttribute("aria-readonly")).toBe("true");
  await act(() => general[0].click());
  expect(document.querySelector("[role=option]")).toBeNull();
  expect(button("Copy link")).toBeDefined();
  expect(fetcher.mock.calls.some(([url]) => url.endsWith("/link"))).toBe(false);
});
