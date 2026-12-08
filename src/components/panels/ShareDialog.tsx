"use client";

import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { HStack, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { api } from "@/lib/client";
import type { Doc, Role, Share, ShareRole, User } from "@/lib/types";
import { errorMessage, usePanelData } from "./usePanelData";

const roleLabels = { editor: "Can edit", commenter: "Can comment", viewer: "View only" };
const roleOptions = Object.entries(roleLabels).map(([value, label]) => ({ value, label }));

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
  const owner = role === "owner";
  const searchPath = owner && query.trim() && !person ? `/api/users?q=${encodeURIComponent(query.trim())}` : null;
  const search = usePanelData<{ users: User[] }>(searchPath);
  const matches = search.data?.users.filter((user) => user.id !== doc.data?.doc.ownerId && !shares.data?.shares.some((share) => share.userId === user.id));
  const loadError = doc.error || shares.error;

  async function update(user: Pick<User, "email">, nextRole: ShareRole | null, userId?: string) {
    setBusy(true);
    setError("");
    try {
      if (nextRole) {
        await api(`${base}/shares`, { method: "PUT", json: { email: user.email, role: nextRole } });
      } else {
        await api(`${base}/shares/${encodeURIComponent(userId!)}`, { method: "DELETE" });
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

  return (
    <LayoutContent>
      <VStack gap={4}>
        {owner && <VStack gap={2}>
          <TextInput label="Find a person" placeholder="Name or email" value={query} isDisabled={busy}
            onChange={(value) => { setQuery(value); setPerson(null); setError(""); }} />
          {searchPath && !search.data && !search.error && <Text>Searching…</Text>}
          {search.error && <Text>{search.error}</Text>}
          {matches?.length === 0 && <Text>No matching people to add.</Text>}
          {!!matches?.length && <List header="Matching people">{matches.map((user) =>
            <ListItem key={user.id} label={user.name} description={user.email}
              onClick={() => { setPerson(user); setQuery(user.email); }} />
          )}</List>}
          {person && <HStack gap={2} wrap="wrap" vAlign="end">
            <Selector label="Access" options={roleOptions} value={newRole} isDisabled={busy}
              onChange={(value) => { if (value) setNewRole(value as ShareRole); }} />
            <Button label="Share" variant="primary" isDisabled={busy} onClick={() => update(person, newRole)} />
          </HStack>}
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
                    onClick={() => update(share, null, share.userId)}>Remove</Button>
                </HStack>}
              </VStack>} endContent={!owner && <Text>{roleLabels[share.role]}</Text>} />
            ))}
          </List>
          {shares.data.shares.length === 0 && <Text color="secondary">Only the owner has access.</Text>}
        </VStack>}
      </VStack>
    </LayoutContent>
  );
}
