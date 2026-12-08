// @vitest-environment happy-dom
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { Server } from "@hocuspocus/server";
import type { Editor } from "@tiptap/react";
import type { Window as TestWindow } from "happy-dom";
import { expect, test, vi } from "vitest";
import { CollabEditor } from "./CollabEditor";

test("a reader sees edits and presence over the socket without editing controls", async () => {
  const server = new Server({ address: "127.0.0.1", port: 0, quiet: true });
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
    await vi.waitFor(() => {
      expect(writers).toHaveLength(1);
      expect(readers).toHaveLength(1);
      expect(status).toHaveBeenLastCalledWith("saved");
    });
    expect(readerHost.textContent).toContain("Read-only document");
    expect(readerHost.querySelector('[role="toolbar"]')).toBeNull();
    expect(readers[0].isEditable).toBe(false);
    await vi.waitFor(() => expect(writerHost.querySelectorAll('[aria-label="Connected people"] svg circle')).toHaveLength(2));
    const bold = writerHost.querySelector<HTMLButtonElement>('button[aria-label="Bold"]')!;
    bold.click();
    writers[0].commands.insertContent("Shared words");
    await vi.waitFor(() => {
      expect(readers[0].getHTML()).toContain("<strong>Shared words</strong>");
      expect(bold.getAttribute("aria-pressed")).toBe("true");
      expect(status).toHaveBeenCalledWith("saving");
      expect(status).toHaveBeenLastCalledWith("saved");
    });
    const undo = writerHost.querySelector<HTMLButtonElement>('button[aria-label="Undo"]')!;
    undo.click();
    await vi.waitFor(() => expect(readers[0].getText()).toBe(""));
    writerHost.querySelector<HTMLButtonElement>('button[aria-label="Redo"]')!.click();
    await vi.waitFor(() => expect(readers[0].getText()).toBe("Shared words"));
  } finally {
    writer.unmount();
    reader.unmount();
    await server.destroy();
    writerHost.remove();
    readerHost.remove();
  }
});
