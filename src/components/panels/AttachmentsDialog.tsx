"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { api } from "@/lib/client";
import type { Attachment } from "@/lib/attachments";
import type { Role } from "@/lib/types";
import { errorMessage, usePanelData } from "./usePanelData";

type Props = { docId: string; role: Role; isOpen: boolean; onClose: () => void };

const formatSize = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export default function AttachmentsDialog({ docId, role, isOpen, onClose }: Props) {
  return (
    <Dialog isOpen={isOpen} purpose="form" onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogHeader title="Attachments" onOpenChange={onClose} />
      {isOpen && <Attachments key={docId} docId={docId} role={role} />}
    </Dialog>
  );
}

function Attachments({ docId, role }: Pick<Props, "docId" | "role">) {
  const base = `/api/docs/${encodeURIComponent(docId)}/attachments`;
  const list = usePanelData<{ attachments: Attachment[] }>(base);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const editable = role === "owner" || role === "editor";

  async function run(request: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request();
      list.refresh();
      setNotice(done);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    void run(() => api(base, { method: "POST", body }), `Uploaded ${file.name}. It is attached to this document for everyone with access.`);
  }

  return (
    <LayoutContent>
      <VStack gap={4}>
        {editable && <HStack gap={2} vAlign="center" wrap="wrap">
          <input ref={input} type="file" hidden onChange={upload} aria-label="File to attach" />
          <Button label="Upload file" variant="primary" isLoading={busy} isDisabled={busy} onClick={() => input.current?.click()} />
          <Text type="supporting">Up to 2 MB</Text>
        </HStack>}
        {error && <Text>{error}</Text>}
        {notice && <output aria-live="polite"><Text weight="semibold">{notice}</Text></output>}
        {list.error && <VStack gap={1}>
          <Text>{list.error}</Text>
          <Button label="Retry loading attachments" onClick={list.refresh} />
        </VStack>}
        {!list.data && !list.error && <Text>Loading attachments…</Text>}
        {list.data?.attachments.length === 0 && <Text color="secondary">No attachments yet.</Text>}
        {!!list.data?.attachments.length && <List header="Files" hasDividers>
          {list.data.attachments.map((a) => (
            <ListItem key={a.id} label={a.name}
              description={`${formatSize(a.size)} · ${a.uploaderName}`}
              endContent={<HStack gap={1}>
                <Button label={`Download ${a.name}`} variant="secondary" size="sm" href={`${base}/${encodeURIComponent(a.id)}`}>Download</Button>
                {editable && <Button label={`Remove ${a.name}`} variant="ghost" size="sm" isDisabled={busy}
                  onClick={() => run(() => api(`${base}/${encodeURIComponent(a.id)}`, { method: "DELETE" }), `Removed ${a.name}.`)}>Remove</Button>}
              </HStack>} />
          ))}
        </List>}
      </VStack>
    </LayoutContent>
  );
}
