"use client";

import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useClipboard } from "@astryxdesign/core/hooks";
import { api } from "@/lib/client";
import type { Doc, LinkAccess, Role, Share, ShareRole, User } from "@/lib/types";
import { errorMessage, usePanelData } from "./usePanelData";

const roleLabels = { editor: "Can edit", commenter: "Can comment", viewer: "View only" };
const roleOptions = Object.entries(roleLabels).map(([value, label]) => ({ value, label }));
const linkLabels: Record<LinkAccess, string> = {
  none: "Restricted (only people added)",
  viewer: "Anyone with the link can view",
  commenter: "Anyone with the link can comment",
  editor: "Anyone with the link can edit",
};
const linkOptions = Object.entries(linkLabels).map(([value, label]) => ({ value, label }));

type Props = { docId: string; role: Role; isOpen: boolean; onClose: () => void };

export default function ShareDialog({ docId, role, isOpen, onClose }: Props) {
  return (
    <Dialog isOpen={isOpen} purpose="form" onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogHeader title="Share document" onOpenChange={onClose} />
      {isOpen && <ShareAccess key={docId} docId={docId} role={role} />}
    </Dialog>
  );
}

function ShareAccess({ docId, role }: Pick<Props, "docId" | "role">) {
  const base = `/api/docs/${encodeURIComponent(docId)}`;
  const doc = usePanelData<{ doc: Doc }>(base);
  const shares = usePanelData<{ shares: Share[] }>(`${base}/shares`);
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState<User | null>(null);
  const [newRole, setNewRole] = useState<ShareRole>("viewer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedLink, setSavedLink] = useState<LinkAccess | null>(null);
  const { copy, isCopied } = useClipboard({ announce: "Link copied" });
  const owner = role === "owner";
  const linkAccess = savedLink ?? doc.data?.doc.linkAccess ?? "none";
  const searchPath = owner && query.trim() && !person ? `/api/users?q=${encodeURIComponent(query.trim())}` : null;
  const search = usePanelData<{ users: User[] }>(searchPath);
  const matches = search.data?.users.filter((user) => user.id !== doc.data?.doc.ownerId && !shares.data?.shares.some((share) => share.userId === user.id));
  const loadError = doc.error || shares.error;

  async function update(user: Share | User, nextRole: ShareRole | null) {
    setBusy(true);
    setError("");
    try {
      if (nextRole) {
        await api(`${base}/shares`, { method: "PUT", json: { email: user.email, role: nextRole } });
      } else if ("userId" in user) {
        await api(`${base}/shares/${encodeURIComponent(user.userId)}`, { method: "DELETE" });
      }
      shares.refresh();
      if (person?.email === user.email) {
        setQuery("");
        setPerson(null);
      }
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function changeLink(access: LinkAccess) {
    setBusy(true);
    setError("");
    try {
      setSavedLink((await api<{ linkAccess: LinkAccess }>(`${base}/link`, { method: "PUT", json: { access } })).linkAccess);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!(await copy(`${window.location.origin}/docs/${encodeURIComponent(docId)}`))) setError("Could not copy the link. Copy it from the address bar.");
  }

  return (
    <LayoutContent>
      <VStack gap={4}>
        {owner && <VStack gap={2}>
          <HStack gap={2} wrap="wrap" vAlign="end">
            <TextInput label="Find a person" placeholder="Name or email" value={query} isDisabled={busy}
              onChange={(value) => { setQuery(value); setPerson(null); setError(""); }} />
            <Selector label="Access" options={roleOptions} value={newRole} isDisabled={busy}
              onChange={(value) => { if (value) setNewRole(value as ShareRole); }} />
            <Button label="Share" variant="primary" isDisabled={busy || !person} onClick={() => person && update(person, newRole)} />
          </HStack>
          {searchPath && !search.data && !search.error && <Text>Searching…</Text>}
          {search.error && <Text>{search.error}</Text>}
          {matches?.length === 0 && <Text>No matching people to add.</Text>}
          {!!matches?.length && <List header="Matching people">{matches.map((user) =>
            <ListItem key={user.id} label={user.name} description={user.email}
              onClick={() => { setPerson(user); setQuery(user.email); }} />
          )}</List>}
        </VStack>}
        {error && <Text>{error}</Text>}
        {loadError && <VStack gap={1}>
          <Text>{loadError}</Text>
          <Button label="Retry loading access" onClick={() => { doc.refresh(); shares.refresh(); }} />
        </VStack>}
        {(!doc.data || !shares.data) && !loadError && <Text>Loading access…</Text>}
        {doc.data && shares.data && <VStack gap={2}>
          <List header="People with access" hasDividers>
            <ListItem label={doc.data.doc.ownerName} endContent={<Text color="secondary">Owner</Text>} />
            {shares.data.shares.map((share) => (
              <ListItem key={share.userId} label={share.name} description={<VStack gap={1}>
                <Text color="secondary">{share.email}</Text>
                {owner && <HStack gap={1} wrap="wrap">
                  <Selector label={`Access for ${share.name}`} isLabelHidden options={roleOptions} value={share.role}
                    isDisabled={busy} onChange={(value) => { if (value) void update(share, value as ShareRole); }} />
                  <Button label={`Remove ${share.name}`} variant="ghost" size="sm" isDisabled={busy}
                    onClick={() => update(share, null)}>Remove</Button>
                </HStack>}
              </VStack>} endContent={!owner && <Text>{roleLabels[share.role]}</Text>} />
            ))}
          </List>
          {shares.data.shares.length === 0 && <Text color="secondary">Only the owner has access.</Text>}
          <HStack gap={2} wrap="wrap" vAlign="end">
            <Selector label="General access" options={linkOptions} value={linkAccess} isDisabled={busy} isReadOnly={!owner}
              onChange={(value) => { if (value && value !== linkAccess) void changeLink(value as LinkAccess); }} />
            <Button label={isCopied ? "Link copied" : "Copy link"} onClick={copyLink} />
          </HStack>
        </VStack>}
      </VStack>
    </LayoutContent>
  );
}
