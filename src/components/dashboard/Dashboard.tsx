"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Plus, Search, Upload } from "lucide-react";
import { TextInput } from "@astryxdesign/core/TextInput";
import { AppHeader } from "@/components/AppHeader";
import { DocumentRows } from "./DocumentRows";
import styles from "./dashboard.module.css";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { api } from "@/lib/client";
import { IMPORT_EXTENSIONS, MAX_UPLOAD_BYTES, type DocSummary, type Share, type User } from "@/lib/types";

type Documents = { owned: DocSummary[]; shared: DocSummary[] };

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function Dashboard({ user }: { user: User }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(0);
  const [counts, setCounts] = useState<Record<string, number | null>>({});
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
      .then(async (result) => {
        if (controller.signal.aborted) return;
        setNow(Date.now());
        setDocuments(result);
        await Promise.all(result.owned.map(async ({ id }) => {
          let count: number | null = null;
          try {
            const { shares } = await api<{ shares: Share[] }>(`/api/docs/${encodeURIComponent(id)}/shares`, { signal: controller.signal });
            count = shares.length;
          } catch {
            // Sharing details can become inaccessible between the list and detail requests.
          }
          if (!controller.signal.aborted) setCounts((previous) => ({ ...previous, [id]: count }));
        }));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(error));
      });
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [attempt]);

  async function openNewDocument(file?: File) {
    setActionError("");
    if (file && !IMPORT_EXTENSIONS.some((extension) => file.name.toLowerCase().endsWith(extension))) {
      setActionError(`“${file.name}” is not an accepted file type.`);
      return;
    }
    if (file && file.size > MAX_UPLOAD_BYTES) {
      setActionError("File exceeds the 2 MB limit.");
      return;
    }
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
    <VStack className={styles.shell}>
      <AppHeader user={user} search={
        <VStack className={styles.search}>
          <TextInput type="search" label="Search documents" isLabelHidden placeholder="Search documents"
            value={query} onChange={setQuery} startIcon={<Search size={16} />} controlClassName={styles.searchField} />
        </VStack>
      } />
      <VStack as="main" className={styles.content} gap={6}>
        <VStack gap={3}>
          <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
            <Heading level={1} className={styles.pageTitle}>Documents</Heading>
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Button label="New document" variant="primary" icon={<Plus size={16} />}
                isDisabled={disabled} isLoading={busy === "create"} onClick={() => openNewDocument()} />
              <Button label="Upload file" icon={<Upload size={16} />} aria-describedby="upload-formats"
                isDisabled={disabled} isLoading={busy === "upload"} onClick={() => fileInput.current?.click()} />
              <input ref={fileInput} type="file" hidden accept={IMPORT_EXTENSIONS.join(",")} onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void openNewDocument(file);
              }} />
            </HStack>
          </HStack>
          <Text id="upload-formats" type="supporting" color="secondary">
            Upload supports .txt, .md and .docx files up to 2 MB. Markdown headings, lists, bold and italic are converted.
          </Text>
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
          <DocumentRows key={group} group={group} documents={documents[group]} query={query}
            counts={counts} now={now} disabled={disabled} onDelete={setToDelete} />
        ))}

        <AlertDialog isOpen={toDelete !== null} title="Delete document?"
          description={`“${toDelete?.title ?? ""}” will be permanently deleted for everyone who has access.`}
          actionLabel="Delete document" isActionLoading={busy === "delete"} onAction={deleteDocument}
          onOpenChange={(open) => { if (!open && busy !== "delete") setToDelete(null); }} />
      </VStack>
    </VStack>
  );
}
