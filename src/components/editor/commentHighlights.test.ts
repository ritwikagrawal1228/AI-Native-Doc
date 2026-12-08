// @vitest-environment happy-dom
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { expect, test, vi } from "vitest";
import { CommentHighlights, commentRanges, selectCommentThread, setCommentThreads } from "./commentHighlights";

test("open thread anchors map to decorated ranges that follow edits; resolved threads lose them", () => {
  const onSelect = vi.fn();
  const editor = new Editor({
    element: document.body.appendChild(document.createElement("section")),
    extensions: [StarterKit, CommentHighlights.configure({ onSelect })],
    content: "<p>Hello brave</p><p>new world</p>",
  });
  const threads = [
    { id: "a", quote: "brave\nnew", resolved: false },
    { id: "b", quote: "world", resolved: true },
    { id: "c", quote: "missing", resolved: false },
    { id: "d", quote: null, resolved: false },
  ];
  const { doc } = editor.state;
  const [range] = commentRanges(doc, threads);
  expect(commentRanges(doc, threads)).toHaveLength(1);
  expect(range.id).toBe("a");
  expect(doc.textBetween(range.from, range.to, "\n")).toBe("brave\nnew");

  setCommentThreads(editor, threads);
  const marked = () => [...editor.view.dom.querySelectorAll<HTMLElement>("[data-comment-thread]")];
  expect(marked().map((node) => node.dataset.commentThread)).toEqual(["a", "a"]);
  expect(marked().map((node) => node.textContent).join("|")).toBe("brave|new");

  editor.commands.insertContentAt(1, "Oh, ");
  expect(marked().map((node) => node.textContent).join("|")).toBe("brave|new");

  selectCommentThread(editor, "a");
  expect(marked()[0].className.split(" ")).toHaveLength(2);

  setCommentThreads(editor, threads.map((thread) => ({ ...thread, resolved: true })));
  expect(marked()).toHaveLength(0);
  editor.destroy();
});
