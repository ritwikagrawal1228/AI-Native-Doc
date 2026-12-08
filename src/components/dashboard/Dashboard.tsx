"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { FileInput } from "@astryxdesign/core/FileInput";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { api } from "@/lib/client";
import { IMPORT_EXTENSIONS, MAX_UPLOAD_BYTES, type DocSummary } from "@/lib/types";

type Documents = { owned: DocSummary[]; shared: DocSummary[] };
const sections = { owned: "Owned by me", shared: "Shared with me" } as const;
const access = { owner: "Owner", editor: "Can edit", commenter: "Can comment", viewer: "View only" };

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function Dashboard() {
  const router = useRouter();
  const [navigating, startNavigation] = useTransition();
  const [documents, setDocuments] = useState<Documents | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState<"create" | "upload" | "delete" | null>(null);
  const [toDelete, setToDelete] = useState<DocSummary | null>(null);
  const disabled = busy !== null || navigating;

  useEffect(() => {
    const controller = new AbortController();
    api<Documents>("/api/docs", { signal: controller.signal })
      .then(setDocuments)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(error));
      });
    return () => controller.abort();
  }, [attempt]);

  async function openNewDocument(file?: File) {
    setActionError("");
    setBusy(file ? "upload" : "create");
    try {
      const body = new FormData();
      if (file) body.set("file", file);
      const { doc } = await api<{ doc: DocSummary }>(
        file ? "/api/import" : "/api/docs",
        file ? { method: "POST", body } : { method: "POST", json: {} },
      );
      startNavigation(() => router.push(`/docs/${encodeURIComponent(doc.id)}`));
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  async function deleteDocument() {
    if (!toDelete) return;
    setActionError("");
    setBusy("delete");
    try {
      await api(`/api/docs/${encodeURIComponent(toDelete.id)}`, { method: "DELETE" });
      setDocuments((current) => current && {
        ...current,
        owned: current.owned.filter((doc) => doc.id !== toDelete.id),
      });
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setToDelete(null);
      setBusy(null);
    }
  }

  return (
    <Layout height="auto" contentWidth={960}>
      <LayoutContent label="Documents" role="main" padding={6}>
        <VStack gap={8}>
          <VStack gap={4}>
            <Heading level={1}>Documents</Heading>
            <HStack gap={3} wrap="wrap" vAlign="center">
              <Button label="New document" variant="primary" isDisabled={disabled}
                isLoading={busy === "create"} onClick={() => openNewDocument()} />
              <FileInput label="Upload" isLabelHidden placeholder="Upload" value={null}
                accept={IMPORT_EXTENSIONS.join(",")} maxSize={MAX_UPLOAD_BYTES}
                isDisabled={disabled} isLoading={busy === "upload"}
                aria-describedby="upload-formats"
                onChange={(file) => { if (file instanceof File) void openNewDocument(file); }} />
              <Text id="upload-formats" type="supporting" color="secondary">
                {IMPORT_EXTENSIONS.join(", ")} · 2 MB maximum
              </Text>
            </HStack>
            {actionError && <Banner status="error" title={actionError} />}
          </VStack>

          {loadError ? (
            <Banner status="error" title={loadError} endContent={
              <Button label="Try again" onClick={() => {
                setLoadError("");
                setAttempt((previous) => previous + 1);
              }} />
            } />
          ) : !documents ? (
            <VStack role="status"><Text>Loading documents…</Text></VStack>
          ) : (["owned", "shared"] as const).map((group) => (
            <VStack as="section" key={group} gap={2}>
              <Heading level={2}>{sections[group]}</Heading>
              {documents[group].length === 0 ? (
                <Text color="secondary">{group === "owned"
                  ? "You haven’t created any documents yet."
                  : "No documents have been shared with you yet."}</Text>
              ) : (
                <List hasDividers edge="flush" aria-label={sections[group]}>
                  {documents[group].map((doc) => (
                    <ListItem key={doc.id} label={doc.title} href={`/docs/${encodeURIComponent(doc.id)}`}
                      description={<Text type="supporting" color="secondary" wordBreak="break-word">
                        {group === "shared" && `Owned by ${doc.ownerName} · ${access[doc.role]} · `}
                        Edited {new Date(doc.updatedAt).toLocaleString()}
                      </Text>}
                      endContent={group === "owned" ? (
                        <Button label="Delete" aria-label={`Delete ${doc.title}`} size="sm" variant="ghost"
                          isDisabled={disabled} onClick={() => setToDelete(doc)} />
                      ) : undefined} />
                  ))}
                </List>
              )}
            </VStack>
          ))}

          <AlertDialog isOpen={toDelete !== null} title="Delete document?"
            description={`“${toDelete?.title ?? ""}” will be permanently deleted for everyone who has access.`}
            actionLabel="Delete document" isActionLoading={busy === "delete"} onAction={deleteDocument}
            onOpenChange={(open) => { if (!open && busy !== "delete") setToDelete(null); }} />
        </VStack>
      </LayoutContent>
    </Layout>
  );
}
