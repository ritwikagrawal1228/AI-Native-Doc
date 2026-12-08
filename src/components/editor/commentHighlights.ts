import { Extension, type Editor } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { CommentThread } from "@/lib/types";
import styles from "./editor.module.css";

type Anchor = Pick<CommentThread, "id" | "quote" | "resolved">;
type State = { threads: Anchor[]; active: string | null; decorations: DecorationSet };
const key = new PluginKey<State>("commentHighlights");

// ponytail: the stored anchor is only the quoted text, so a thread maps to the first occurrence of that
// text in the current document. Edits elsewhere (local or remote) keep it; editing inside the quoted text
// or quoting a repeated phrase loses or moves it. Upgrade: store Yjs relative positions with the comment.
export function commentRanges(doc: Node, threads: Anchor[]) {
  let text = "";
  const at: number[] = [];
  doc.descendants((node, pos) => {
    if (node.isTextblock && text) { text += "\n"; at.push(pos); }
    if (node.isText) for (let i = 0; i < node.text!.length; i++) { text += node.text![i]; at.push(pos + i); }
  });
  return threads.flatMap(({ id, quote, resolved }) => {
    const start = quote && !resolved ? text.indexOf(quote) : -1;
    return start < 0 ? [] : [{ id, from: at[start], to: at[start + quote!.length - 1] + 1 }];
  });
}

const ICON = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';

// The highlight itself is plain text to click and edit; the thread opens from the icon shown on hover.
function icon(id: string, onSelect?: (id: string) => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = styles.commentIcon;
  button.contentEditable = "false";
  button.setAttribute("aria-label", "Open comment");
  button.title = "Open comment";
  button.innerHTML = ICON;
  button.addEventListener("mousedown", (event) => event.preventDefault());
  button.addEventListener("click", () => onSelect?.(id));
  return button;
}

function decorate(doc: Node, threads: Anchor[], active: string | null, onSelect?: (id: string) => void) {
  return DecorationSet.create(doc, commentRanges(doc, threads).flatMap(({ id, from, to }) => [
    Decoration.inline(from, to,
      { class: id === active ? `${styles.comment} ${styles.commentActive}` : styles.comment, "data-comment-thread": id }),
    Decoration.widget(to, () => icon(id, onSelect), { side: -1, key: `comment-${id}`, ignoreSelection: true }),
  ]));
}

export function setCommentThreads(editor: Editor, threads: Anchor[]) {
  if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(key, { threads }));
}

export function selectCommentThread(editor: Editor, id: string | null) {
  if (editor.isDestroyed) return;
  editor.view.dispatch(editor.state.tr.setMeta(key, { active: id }));
  if (id) editor.view.dom.querySelector(`[data-comment-thread="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
}

export const CommentHighlights = Extension.create<{ onSelect?: (id: string) => void }>({
  name: "commentHighlights",
  addProseMirrorPlugins() {
    const { onSelect } = this.options;
    return [new Plugin<State>({
      key,
      state: {
        init: () => ({ threads: [], active: null, decorations: DecorationSet.empty }),
        apply(tr, old, _, state: EditorState) {
          const meta = tr.getMeta(key) as Partial<State> | undefined;
          if (!meta && !tr.docChanged) return old;
          const next = { ...old, ...meta };
          return { ...next, decorations: decorate(state.doc, next.threads, next.active, onSelect) };
        },
      },
      props: {
        decorations: (state) => key.getState(state)?.decorations,
      },
    })];
  },
});
