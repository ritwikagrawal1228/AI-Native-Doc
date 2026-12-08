"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { api } from "@/lib/client";
import { MAX_COMMENT_LENGTH, type CommentThread, type Role, type User } from "@/lib/types";
import { errorMessage, usePanelData } from "./usePanelData";
import { Timestamp } from "@astryxdesign/core/Timestamp";
import styles from "./panel.module.css";
import { selectCommentThread, setCommentThreads } from "@/components/editor/commentHighlights";

type Props = { docId: string; role: Role; user: User; editor: Editor | null; focusRequest?: number;
  selected?: string | null; onSelect?: (id: string) => void };

export default function CommentsPanel({ docId, role, user, editor, focusRequest, selected = null, onSelect }: Props) {
  const path = `/api/docs/${encodeURIComponent(docId)}/comments`;
  const { data, error, refresh } = usePanelData<{ threads: CommentThread[] }>(path, 5000);
  const input = useRef<HTMLTextAreaElement>(null);
  const [quote, setQuote] = useState("");
  const [body, setBody] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const writable = role !== "viewer";
  const open = data?.threads.filter((thread) => !thread.resolved);
  const resolved = data?.threads.filter((thread) => thread.resolved);

  useEffect(() => {
    if (!editor) return;
    function updateSelection() {
      if (!editor) return;
      const { from, to } = editor.state.selection;
      const selected = editor.state.doc.textBetween(from, to, "\n").trim();
      if (selected || editor.isFocused) setQuote(selected);
    }
    updateSelection();
    editor.on("selectionUpdate", updateSelection);
    return () => { editor.off("selectionUpdate", updateSelection); };
  }, [editor]);
  useEffect(() => { if (focusRequest) input.current?.focus(); }, [focusRequest]);
  useEffect(() => { if (editor && data) setCommentThreads(editor, data.threads); }, [editor, data]);
  const loaded = !!data;
  useEffect(() => {
    if (editor) selectCommentThread(editor, selected);
    if (selected && loaded) document.getElementById(`comment-thread-${selected}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [editor, selected, loaded]);

  async function change(method: string, id?: string, json?: object) {
    setBusy(true);
    setActionError("");
    try {
      await api(id ? `${path}/${encodeURIComponent(id)}` : path, { method, json });
      refresh();
      return true;
    } catch (cause) {
      setActionError(errorMessage(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function post(selected: boolean) {
    if (!body.trim()) {
      setActionError("Write a comment first.");
      input.current?.focus();
      return;
    }
    if (selected && quote.length > MAX_COMMENT_LENGTH) {
      setActionError(`Select up to ${MAX_COMMENT_LENGTH} characters to quote.`);
      return;
    }
    if (await change("POST", undefined, { body: body.trim(), quote: selected ? quote : null })) setBody("");
  }

  function thread(item: CommentThread) {
    return <VStack key={item.id} as="article" gap={2} className={styles.thread} id={`comment-thread-${item.id}`}
      aria-current={selected === item.id || undefined}>
      <HStack gap={2} vAlign="center">
        <Avatar name={item.authorName} size={28} />
        <VStack gap={0}><Text weight="semibold">{item.authorName}</Text><Timestamp hasTooltip={false} format="relative_short" value={item.createdAt} /></VStack>
      </HStack>
      {item.quote ? <blockquote className={styles.quoted}>{item.quote}</blockquote> :
        <Text type="supporting">General comment</Text>}
      {item.quote && !item.resolved && onSelect &&
        <Button label="Show in document" size="sm" variant="ghost" onClick={() => onSelect(item.id)} />}
      <Text className={styles.bodyText}>{item.body}</Text>
      {item.replies.map((reply) => <HStack key={reply.id} gap={2} className={styles.reply}>
        <Avatar name={reply.authorName} size={20} />
        <VStack gap={1}>
          <HStack gap={1} wrap="wrap" vAlign="center"><Text weight="semibold">{reply.authorName}</Text><Timestamp hasTooltip={false} format="relative_short" value={reply.createdAt} /></HStack>
          <Text className={styles.bodyText}>{reply.body}</Text>
          {writable && reply.authorId === user.id && <Button label="Delete reply" size="sm" variant="ghost" isDisabled={busy}
            onClick={() => change("DELETE", reply.id)} />}
        </VStack>
      </HStack>)}
      {writable && !item.resolved && <form className={styles.formRow} onSubmit={async (event) => {
        event.preventDefault();
        const value = replies[item.id]?.trim();
        if (value && await change("POST", undefined, { body: value, parentId: item.id }))
          setReplies((old) => ({ ...old, [item.id]: "" }));
      }}>
        <TextInput label={`Reply to ${item.authorName}`} isLabelHidden placeholder="Reply" size="sm"
          value={replies[item.id] || ""} onChange={(value) => setReplies((old) => ({ ...old, [item.id]: value }))} />
        <Button label="Reply" type="submit" size="sm" isDisabled={busy || !replies[item.id]?.trim()} />
      </form>}
      {writable && <HStack gap={2}>
        <Button label={item.resolved ? "Reopen" : "Resolve"} size="sm" variant="ghost" isDisabled={busy}
          onClick={() => change("PATCH", item.id, { resolved: !item.resolved })} />
        {item.authorId === user.id && <Button label="Delete thread" size="sm" variant="ghost" isDisabled={busy}
          onClick={() => change("DELETE", item.id)}>Delete</Button>}
      </HStack>}
    </VStack>;
  }

  return <VStack gap={3} className={styles.panel}>
    {writable ? <VStack gap={2} className={styles.composer}>
      <Text type="supporting" className={styles.selection}>{quote ?
        `Selected: “${quote.length > 90 ? quote.slice(0, 90) + "…" : quote}”` : "Select text in the document to comment on it."}</Text>
      <TextArea ref={input} label="New comment" placeholder="Write a comment" value={body} onChange={setBody}
        rows={3} htmlMaxLength={MAX_COMMENT_LENGTH} isDisabled={busy} />
      {actionError && <Text role="alert">{actionError}</Text>}
      <HStack gap={2} wrap="wrap">
        <Button label="Comment on selection" variant="primary" isDisabled={busy || !quote} onClick={() => post(true)} />
        <Button label="General comment" isDisabled={busy} onClick={() => post(false)} />
      </HStack>
    </VStack> : <Text type="supporting">You have view-only access. You can read comments but not add any.</Text>}
    {error && <VStack gap={1}><Text>{error}</Text><Button label="Retry loading comments" onClick={refresh} /></VStack>}
    {!data && !error && <Text>Loading comments…</Text>}
    {open?.length === 0 && <VStack gap={1} className={styles.empty}>
      <Text weight="semibold">No open comments</Text>
      {writable && <Text type="supporting">Select text and comment on it, or leave a general comment.</Text>}
    </VStack>}
    {open?.map(thread)}
    {!!resolved?.length && <details className={styles.resolved}>
      <summary>Resolved ({resolved.length})</summary>{resolved.map(thread)}
    </details>}
  </VStack>;
}
