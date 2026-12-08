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

function decorate(doc: Node, threads: Anchor[], active: string | null) {
  return DecorationSet.create(doc, commentRanges(doc, threads).map(({ id, from, to }) => Decoration.inline(from, to,
    { class: id === active ? `${styles.comment} ${styles.commentActive}` : styles.comment, "data-comment-thread": id })));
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
          return { ...next, decorations: decorate(state.doc, next.threads, next.active) };
        },
      },
      props: {
        decorations: (state) => key.getState(state)?.decorations,
        handleClick(view, pos) {
          // By document position, not event target: a click can land on a text node or a nested mark.
          const hit = commentRanges(view.state.doc, key.getState(view.state)?.threads ?? []).find((r) => pos >= r.from && pos <= r.to);
          if (hit) onSelect?.(hit.id);
          return false;
        },
      },
    })];
  },
});
