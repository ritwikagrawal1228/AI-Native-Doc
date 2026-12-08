// @vitest-environment happy-dom
import type { Socket } from "node:net";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { Server } from "@hocuspocus/server";
import type { Editor } from "@tiptap/react";
import type { Window as TestWindow } from "happy-dom";
import { expect, test, vi } from "vitest";
import { applyUpdate, encodeStateAsUpdate, XmlElement } from "yjs";
import { CollabEditor } from "./CollabEditor";

test("a reader sees edits and presence over the socket without editing controls", { timeout: 30_000 }, async () => {
  const waitForSync = (assert: () => void) => vi.waitFor(assert, { timeout: 10_000 });
  let readOnly = false;
  let saved: Uint8Array | undefined;
  const server = new Server({
    address: "127.0.0.1", port: 0, quiet: true,
    onAuthenticate: async ({ connectionConfig }) => { connectionConfig.readOnly = readOnly; },
    onLoadDocument: async ({ document }) => {
      if (saved) applyUpdate(document, saved);
      else document.getXmlFragment("default").insert(0, [new XmlElement("paragraph")]);
    },
    onStoreDocument: async ({ document }) => {
      saved = encodeStateAsUpdate(document);
    },
  });
  const sockets: Socket[] = [];
  server.httpServer.on("connection", (socket) => sockets.push(socket));
  await server.listen();
  (window as unknown as TestWindow).happyDOM.setURL(`http://127.0.0.1:${server.address.port}/docs/shared`);
  const writerHost = document.body.appendChild(document.createElement("section"));
  const readerHost = document.body.appendChild(document.createElement("section"));
  const writer = createRoot(writerHost);
  const reader = createRoot(readerHost);
  const status = vi.fn();
  const writers: Editor[] = [];
  const readers: Editor[] = [];
  try {
    writer.render(createElement(CollabEditor, {
      docId: "shared", role: "owner", user: { id: "a", name: "Alice", email: "a@example.com", color: "#1f4fd1" },
      onReady: (editor) => writers.push(editor), onStatus: status,
    }));
    reader.render(createElement(CollabEditor, {
      docId: "shared", role: "viewer", user: { id: "b", name: "Bob", email: "b@example.com", color: "#b4530a" },
      onReady: (editor) => readers.push(editor),
    }));
    await waitForSync(() => {
      expect(writers).toHaveLength(1);
      expect(readers).toHaveLength(1);
      expect(status).toHaveBeenLastCalledWith("saved");
    });
    expect(readerHost.textContent).toContain("Read-only document");
    expect(readerHost.querySelector('[role="toolbar"]')).toBeNull();
    expect(readers[0].isEditable).toBe(false);
    await waitForSync(() => expect(writerHost.querySelectorAll('[aria-label="Connected people"] svg circle')).toHaveLength(2));
    expect(writerHost.querySelector('[role="img"][aria-label="Bob"]')).toBeTruthy();
    expect(Array.from(writerHost.querySelectorAll('[role="toolbar"] button[aria-label]'),
      (button) => button.getAttribute("aria-label"))).toEqual([
      "Bold", "Italic", "Underline", "Heading 1", "Heading 2", "Heading 3", "Paragraph",
      "Bullet list", "Numbered list", "Undo", "Redo",
    ]);
    const bold = writerHost.querySelector<HTMLButtonElement>('button[aria-label="Bold"]')!;
    bold.click();
    writers[0].commands.insertContent("Shared words");
    await waitForSync(() => {
      expect(readers[0].getHTML()).toContain("<strong>Shared words</strong>");
      expect(bold.getAttribute("aria-pressed")).toBe("true");
      expect(readerHost.querySelector(".collaboration-carets__label")?.textContent).toBe("Alice");
      expect(status).toHaveBeenCalledWith("saving");
      expect(status).toHaveBeenLastCalledWith("saved");
    });
    const undo = writerHost.querySelector<HTMLButtonElement>('button[aria-label="Undo"]')!;
    undo.click();
    await waitForSync(() => expect(readers[0].getText()).toBe(""));
    writerHost.querySelector<HTMLButtonElement>('button[aria-label="Redo"]')!.click();
    await waitForSync(() => expect(readers[0].getText()).toBe("Shared words"));
    readOnly = true;
    for (const socket of sockets) socket.destroy();
    await waitForSync(() => expect(status).toHaveBeenCalledWith("offline"));
    await waitForSync(() => {
      expect(status).toHaveBeenLastCalledWith("saved");
      expect(writers[0].isEditable).toBe(false);
      expect(writerHost.querySelector('[role="toolbar"]')).toBeNull();
    });
  } finally {
    writer.unmount();
    reader.unmount();
    await server.destroy();
    writerHost.remove();
    readerHost.remove();
  }
  expect(writers[0].isDestroyed).toBe(true);
  expect(readers[0].isDestroyed).toBe(true);
  expect(server.hocuspocus.getConnectionsCount()).toBe(0);
});
