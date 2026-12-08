"use client";

import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { api } from "@/lib/client";
import { MAX_COMMENT_LENGTH, type Comment, type CommentThread, type Role, type User } from "@/lib/types";
import { errorMessage, usePanelData } from "./usePanelData";

type Props = { docId: string; role: Role; user: User; editor: Editor | null };

export default function CommentsPanel({ docId, role, user, editor }: Props) {
  const path = `/api/docs/${encodeURIComponent(docId)}/comments`;
  const { data, error, refresh } = usePanelData<{ threads: CommentThread[] }>(path, 5000);
  const [quote, setQuote] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const writable = role !== "viewer";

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

  function startComment() {
    const selection = editor?.state.selection;
    const selected = selection && editor ? editor.state.doc.textBetween(selection.from, selection.to, "\n") : "";
    if (selected.length > MAX_COMMENT_LENGTH) {
      setActionError(`Select up to ${MAX_COMMENT_LENGTH} characters to quote.`);
      return;
    }
    setQuote(selected);
    setActionError("");
  }

  function comment(comment: Comment) {
    return <VStack gap={1}>
      <HStack gap={2} wrap="wrap">
        <Text weight="semibold">{comment.authorName}</Text>
        <Text type="supporting" color="secondary">{new Date(comment.createdAt).toLocaleString()}</Text>
      </HStack>
      <Text className="whitespace-pre-wrap break-words">{comment.body}</Text>
      {writable && comment.authorId === user.id && <Button label={comment.parentId ? "Delete reply" : "Delete thread"}
        variant="ghost" size="sm" isDisabled={busy} onClick={() => change("DELETE", comment.id)} />}
    </VStack>;
  }

  return <VStack gap={4}>
    {writable && (quote === null ? <Button label="Comment on selection" onClick={startComment} /> :
      <VStack gap={2}>
        {quote && <Text color="secondary">“{quote}”</Text>}
        <TextArea label={quote ? "Comment on selection" : "General comment"} value={body} onChange={setBody}
          hasAutoFocus isDisabled={busy} htmlMaxLength={MAX_COMMENT_LENGTH} />
        <HStack gap={2}>
          <Button label="Post comment" variant="primary" isDisabled={busy || !body.trim()}
            onClick={async () => {
              if (await change("POST", undefined, { body: body.trim(), quote: quote || null })) {
                setBody("");
                setQuote(null);
              }
            }} />
          <Button label="Cancel" variant="ghost" isDisabled={busy} onClick={() => { setBody(""); setQuote(null); }} />
        </HStack>
      </VStack>)}
    {actionError && <Text>{actionError}</Text>}
    {error && <VStack gap={1}><Text>{error}</Text><Button label="Retry loading comments" onClick={refresh} /></VStack>}
    {!data && !error && <Text>Loading comments…</Text>}
    {data?.threads.length === 0 && <Text color="secondary">No comments yet.</Text>}
    {data?.threads.map((thread) => <VStack key={thread.id} as="article" gap={2}>
      <Divider />
      {thread.quote && <Text color="secondary" className="break-words">“{thread.quote}”</Text>}
      {thread.resolved && <Text type="supporting" weight="semibold">Resolved</Text>}
      {comment(thread)}
      {thread.replies.map((item) => <VStack key={item.id} paddingInlineStart={3}>{comment(item)}</VStack>)}
      {writable && <HStack gap={2} wrap="wrap">
        {!thread.resolved && replyTo !== thread.id && <Button label="Reply" size="sm" isDisabled={busy}
          onClick={() => { setReplyTo(thread.id); setReply(""); }} />}
        <Button label={thread.resolved ? "Reopen" : "Resolve"} size="sm" variant="ghost" isDisabled={busy}
          onClick={() => change("PATCH", thread.id, { resolved: !thread.resolved })} />
      </HStack>}
      {writable && !thread.resolved && replyTo === thread.id && <VStack gap={2}>
        <TextArea label={`Reply to ${thread.authorName}`} value={reply} onChange={setReply}
          htmlMaxLength={MAX_COMMENT_LENGTH} isDisabled={busy} hasAutoFocus />
        <HStack gap={2}>
          <Button label="Post reply" variant="primary" isDisabled={busy || !reply.trim()}
            onClick={async () => {
              if (await change("POST", undefined, { body: reply.trim(), parentId: thread.id })) {
                setReply("");
                setReplyTo(null);
              }
            }} />
          <Button label="Cancel reply" variant="ghost" isDisabled={busy} onClick={() => setReplyTo(null)} />
        </HStack>
      </VStack>}
    </VStack>)}
  </VStack>;
}
