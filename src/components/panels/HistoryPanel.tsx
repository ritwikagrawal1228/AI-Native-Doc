"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { DOMParser as SchemaParser } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { Button } from "@astryxdesign/core/Button";
import { Avatar } from "@astryxdesign/core/Avatar";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { api } from "@/lib/client";
import { sanitizeHtml } from "@/lib/sanitize";
import type { Doc, Role, Version, VersionSummary } from "@/lib/types";
import { diffVersions } from "@/lib/version-diff";
import { errorMessage, usePanelData } from "./usePanelData";
import { Timestamp } from "@astryxdesign/core/Timestamp";
import styles from "./panel.module.css";

type Props = { docId: string; role: Role; editor: Editor | null; previewHost?: HTMLElement | null };

async function waitForStoredContent(docPath: string, editor: Editor) {
  const parser = SchemaParser.fromSchema(editor.schema);
  const parse = (html: string) => parser.parse(new DOMParser().parseFromString(html, "text/html").body);
  const expected = parse(sanitizeHtml(editor.getHTML()));
  // The collaboration server writes sanitized HTML after a debounce.
  const deadline = Date.now() + 15_000;
  do {
    const { doc } = await api<{ doc: Doc }>(docPath, { cache: "no-store" });
    if (expected.eq(parse(doc.content))) return;
    await new Promise((resolve) => setTimeout(resolve, 400));
  } while (Date.now() < deadline);
  throw new Error("The document has not finished syncing. Check your connection and try again.");
}

export default function HistoryPanel({ docId, role, editor, previewHost }: Props) {
  const docPath = `/api/docs/${encodeURIComponent(docId)}`;
  const path = `${docPath}/versions`;
  const versions = usePanelData<{ versions: VersionSummary[] }>(path);
  const [id, setId] = useState<string | null>(null);
  const selected = usePanelData<{ version: Version }>(id ? `${path}/${encodeURIComponent(id)}` : null);
  const version = selected.data?.version;
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const writable = role === "owner" || role === "editor";

  const subscribe = useCallback((notify: () => void) => {
    if (!version || !editor) return () => {};
    editor.on("update", notify);
    return () => { editor.off("update", notify); };
  }, [version, editor]);
  const html = useSyncExternalStore(subscribe, () => version && editor ? editor.getHTML() : "", () => "");
  const diff = useMemo(() => version && editor ? diffVersions(version.content, html) : [], [version, editor, html]);
  const totals = useMemo(() => {
    let added = 0, removed = 0;
    for (const part of diff) {
      const words = part.value.match(/\S+/g)?.length ?? 0;
      if (part.added) added += words;
      if (part.removed) removed += words;
    }
    return { added, removed };
  }, [diff]);

  async function save(restore?: Version) {
    if (!editor || !writable) return;
    setBusy(true);
    setFeedback("");
    let applied = false;
    try {
      if (restore) {
        if (!editor.commands.setContent(restore.content)) throw new Error("The editor could not restore this version.");
        applied = true;
        setConfirm(false);
      }
      await waitForStoredContent(docPath, editor);
      const note = restore ? `Restored from ${new Date(restore.createdAt).toLocaleString()}` : message.trim();
      await api<{ version: Version }>(path, { method: "POST", json: note ? { message: note } : {} });
      versions.refresh();
      setId(null);
      if (!restore) setMessage("");
      setFeedback(restore ? "Version restored." : "Version saved.");
    } catch (cause) {
      setFeedback(`${applied ? "Content restored in the editor. Saving its version failed. " : ""}${errorMessage(cause)}`);
    } finally {
      setBusy(false);
    }
  }

  const comparison = version && <VStack gap={3} className={styles.comparison}>
    <HStack gap={3} wrap="wrap" vAlign="center" className={styles.comparisonBar}>
      <VStack gap={1} className={styles.versionInfo}>
        <Text weight="bold">Version <code>{version.hash.slice(0, 7)}</code>: {version.message || version.title}</Text>
        <Text type="supporting">{version.authorName}, {new Date(version.createdAt).toLocaleString()}. Changes from this version to the current text.</Text>
      </VStack>
      {editor && <HStack gap={2} className={styles.legend}>
        <Text className={styles.added}>{totals.added} {totals.added === 1 ? "word" : "words"} added</Text><Text className={styles.removed}>{totals.removed} removed</Text>
      </HStack>}
      <HStack gap={2} wrap="wrap">
        <Button label="Back to current" isDisabled={busy} onClick={() => { setId(null); setConfirm(false); }} />
        {writable && !confirm && <Button label="Restore this version" variant="primary" isDisabled={busy || !editor} onClick={() => setConfirm(true)} />}
      </HStack>
      {confirm && <VStack gap={2}>
        <Text>Replace the current document content with this version for everyone?</Text>
        <HStack gap={2}><Button label="Confirm restore" variant="primary" isDisabled={busy} onClick={() => save(version)} />
          <Button label="Cancel" isDisabled={busy} onClick={() => setConfirm(false)} /></HStack>
      </VStack>}
    </HStack>
    <article className={styles.diff} aria-label="Comparison">
      {editor ? diff.map((part, i) => part.added ? <ins key={i}>{part.value}</ins> :
        part.removed ? <del key={i}>{part.value}</del> : part.value) : <Text>Waiting for the editor…</Text>}
    </article>
  </VStack>;

  return <VStack gap={3} className={styles.panel}>
    {writable ? <form className={styles.composer} onSubmit={(event) => { event.preventDefault(); if (editor && !busy) void save(); }}>
      <label htmlFor="version-message">Save a named version</label>
      <HStack gap={2} className={styles.formRow}>
        <TextInput id="version-message" label="Save a named version" isLabelHidden placeholder="What changed?" value={message} onChange={setMessage} isDisabled={busy} />
        <Button label="Save version" type="submit" variant="primary" isDisabled={busy || !editor} />
      </HStack>
      <Text type="supporting">Edits are saved automatically. Save a named version to compare or restore it later.</Text>
    </form> : <Text type="supporting">Only editors can save or restore versions. Click any version to compare it with the current text.</Text>}
    {(busy || feedback) && <Text role="status">{busy ? "Saving version…" : feedback}</Text>}
    {versions.error && <VStack gap={1}><Text>{versions.error}</Text><Button label="Retry loading history" onClick={versions.refresh} /></VStack>}
    {!versions.data && !versions.error && <Text>Loading history…</Text>}
    {versions.data?.versions.length === 0 && <Text color="secondary">No saved versions yet.</Text>}
    {!!versions.data?.versions.length && <section className={styles.versions} aria-label="Saved versions">
      <List edge="flush">{versions.data.versions.map((item, i) => <ListItem key={item.id} isSelected={id === item.id} isDisabled={busy}
        onClick={() => { setId(item.id); setConfirm(false); setFeedback(""); }}
        label={<VStack gap={1}>
          <HStack gap={2} vAlign="center"><code>{item.hash.slice(0, 7)}</code>{i === 0 && <Text className={styles.latest}>Latest</Text>}</HStack>
          <Text weight="semibold">{item.message || item.title}</Text>
        </VStack>}
        description={<HStack gap={2} vAlign="center" className={styles.byline}>
          <Avatar name={item.authorName} size={20} /><Text type="supporting">{item.authorName}</Text><Timestamp hasTooltip={false} format="relative_short" value={item.createdAt} />
        </HStack>} />)}</List>
    </section>}
    {id && !version && !selected.error && <Text>Loading version…</Text>}
    {selected.error && <VStack gap={1}><Text>{selected.error}</Text><Button label="Retry loading version" onClick={selected.refresh} /></VStack>}
    {comparison && (previewHost ? createPortal(comparison, previewHost) : comparison)}
  </VStack>;
}
