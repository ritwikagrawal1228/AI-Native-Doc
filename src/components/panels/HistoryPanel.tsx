"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { DOMParser as SchemaParser } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { api } from "@/lib/client";
import { sanitizeHtml } from "@/lib/sanitize";
import type { Doc, Role, Version, VersionSummary } from "@/lib/types";
import { diffVersions } from "@/lib/version-diff";
import { errorMessage, usePanelData } from "./usePanelData";

type Props = { docId: string; role: Role; editor: Editor | null };

export async function waitForStoredContent(docPath: string, editor: Editor) {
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

export default function HistoryPanel({ docId, role, editor }: Props) {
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
  const changed = diff.some((part) => part.added || part.removed);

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
      const { version: saved } = await api<{ version: Version }>(path, { method: "POST", json: note ? { message: note } : {} });
      versions.refresh();
      setId(saved.id);
      if (!restore) setMessage("");
      setFeedback(restore ? "Version restored." : "Version saved.");
    } catch (cause) {
      setFeedback(`${applied ? "Content restored in the editor. Saving its version failed. " : ""}${errorMessage(cause)}`);
    } finally {
      setBusy(false);
    }
  }

  return <VStack gap={4}>
    {writable && <VStack gap={2}>
      <TextInput label="Version message" isOptional value={message} onChange={setMessage} isDisabled={busy} />
      <Button label="Save version" variant="primary" isDisabled={busy || !editor} onClick={() => save()} />
    </VStack>}
    {(busy || feedback) && <Text role="status">{busy ? "Saving version…" : feedback}</Text>}
    {versions.error && <VStack gap={1}><Text>{versions.error}</Text><Button label="Retry loading history" onClick={versions.refresh} /></VStack>}
    {!versions.data && !versions.error && <Text>Loading history…</Text>}
    {versions.data?.versions.length === 0 && <Text color="secondary">No saved versions yet.</Text>}
    {!!versions.data?.versions.length && <List header="Saved versions" hasDividers>
      {versions.data.versions.map((item) => <ListItem key={item.id} label={item.message || item.title} isSelected={id === item.id}
        description={<VStack gap={0.5}>
          <Text type="supporting">{item.authorName} · {new Date(item.createdAt).toLocaleString()}</Text>
          <Text type="code" color="secondary">{item.hash.slice(0, 8)}</Text>
        </VStack>} isDisabled={busy} onClick={() => { setId(item.id); setConfirm(false); setFeedback(""); }} />)}
    </List>}
    {id && !version && !selected.error && <Text>Loading version…</Text>}
    {selected.error && <VStack gap={1}><Text>{selected.error}</Text><Button label="Retry loading version" onClick={selected.refresh} /></VStack>}
    {version && <VStack gap={3}>
      <Divider />
      <Text as="h3" weight="semibold">{version.title}</Text>
      <article aria-label="Saved version content" className="break-words" dangerouslySetInnerHTML={{ __html: version.content }} />
      <Text as="h3" weight="semibold">Changes since this version</Text>
      {!editor ? <Text color="secondary">Waiting for the editor…</Text> :
        changed ? <VStack gap={1}>
          <Text type="supporting" color="secondary">Underlined words were added. Crossed-out words were removed.</Text>
          <Text className="whitespace-pre-wrap break-words">{diff.map((part, i) => part.added ?
            <ins key={i}>{part.value}</ins> : part.removed ? <del key={i}>{part.value}</del> : part.value)}</Text>
        </VStack> : <Text color="secondary">No word changes.</Text>}
      {writable && (confirm ? <VStack gap={2}>
        <Text>Replace the current document content with this version for everyone?</Text>
        <HStack gap={2} wrap="wrap">
          <Button label="Confirm restore" variant="primary" isDisabled={busy || !editor} onClick={() => save(version)} />
          <Button label="Cancel" isDisabled={busy} onClick={() => setConfirm(false)} />
        </HStack>
      </VStack> : <Button label="Restore this version" isDisabled={busy || !editor} onClick={() => setConfirm(true)} />)}
    </VStack>}
  </VStack>;
}
