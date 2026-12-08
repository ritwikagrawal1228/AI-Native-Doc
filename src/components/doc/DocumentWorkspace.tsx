"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Editor } from "@tiptap/react";
import { Button } from "@astryxdesign/core/Button";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, Layout, LayoutContent, LayoutPanel, VStack } from "@astryxdesign/core/Layout";
import { IconButton } from "@astryxdesign/core/IconButton";
import { ArrowLeft, Download, FileCog, FileText, FileUp, History, MessageSquare, Paperclip, Play, Printer, UserPlus, X } from "lucide-react";
import AttachmentsDialog from "@/components/panels/AttachmentsDialog";
import { Popover } from "@astryxdesign/core/Popover";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import styles from "./workspace.module.css";
import { Token } from "@astryxdesign/core/Token";
import { DashboardAccount } from "@/components/AppHeader";
import { CollabEditor } from "@/components/editor/CollabEditor";
import CommentsPanel from "@/components/panels/CommentsPanel";
import HistoryPanel from "@/components/panels/HistoryPanel";
import ShareDialog from "@/components/panels/ShareDialog";
import { api } from "@/lib/client";
import { IMPORT_EXTENSIONS, type Doc, type Role, type User } from "@/lib/types";
import { defaultPageSetup, loadPageSetup, orientations, pageRule, pageSizes, savePageSetup, type PageSetup } from "./pageSetup";

const roleLabels = { owner: "Owner", editor: "Can edit", commenter: "Can comment", viewer: "View only" };
const statusLabels = { connecting: "Connecting", saving: "Saving", saved: "Saved", offline: "Offline" };

interface Props {
  docId: string;
  initialTitle: string;
  role: Role;
  user: User;
}

export function DocumentWorkspace({ docId, initialTitle, role, user }: Props) {
  const [title, setTitle] = useState(initialTitle);
  const [savedTitle, setSavedTitle] = useState(initialTitle);
  const [renaming, setRenaming] = useState(false);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [status, setStatus] = useState<keyof typeof statusLabels>("connecting");
  const [sharing, setSharing] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [toolbarHost, setToolbarHost] = useState<HTMLElement | null>(null);
  const [previewHost, setPreviewHost] = useState<HTMLElement | null>(null);
  const [focusComment, setFocusComment] = useState(0);
  const [thread, setThread] = useState<string | null>(null);
  const [panel, setPanel] = useState<"Comments" | "History" | null>(null);
  const [presenceHost, setPresenceHost] = useState<HTMLElement | null>(null);
  const [pageSetup, setPageSetup] = useState(defaultPageSetup);
  const [importNote, setImportNote] = useState("");
  const importInput = useRef<HTMLInputElement>(null);
  const isMobile = useMediaQuery("(max-width: 768px)");
  const editable = role === "owner" || role === "editor";
  const docPath = `/api/docs/${encodeURIComponent(docId)}`;
  const size = isMobile ? "sm" : "md";

  useEffect(() => setPageSetup(loadPageSetup(docId)), [docId]);
  // Leaving the document (tab hidden, page closed, or navigating away) saves a version; the server skips it when nothing changed.
  // ponytail: snapshots what the collab server has persisted, so the last second of typing can miss this version.
  useEffect(() => {
    if (!editable) return;
    const save = () => void fetch(`${docPath}/versions`, {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Auto-saved on leaving" }),
    }).catch(() => {});
    const hidden = () => { if (document.visibilityState === "hidden") save(); };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", save);
    return () => { document.removeEventListener("visibilitychange", hidden); window.removeEventListener("pagehide", save); save(); };
  }, [editable, docPath]);

  function changePageSetup(next: PageSetup) {
    setPageSetup(next);
    savePageSetup(docId, next);
  }

  async function importFile(file: File | undefined) {
    if (!file || !editor) return;
    const body = new FormData();
    body.append("file", file);
    try {
      const { html } = await api<{ html: string }>(`${docPath}/import`, { method: "POST", body });
      editor.chain().focus().insertContent(html).run();
      setImportNote(`Imported ${file.name}`);
    } catch (cause) {
      setImportNote(cause instanceof Error ? cause.message : "Could not import the file.");
    }
  }

  async function rename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editable || renaming || title === savedTitle) return;
    setRenaming(true);
    setError("");
    try {
      const { doc } = await api<{ doc: Doc }>(docPath, { method: "PATCH", json: { title } });
      setSavedTitle(doc.title);
      setTitle(doc.title);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not rename the document.");
    } finally {
      setRenaming(false);
    }
  }

  const sidePanel = panel && (
    <LayoutPanel label={panel === "History" ? "Version history" : panel} role="complementary" width={isMobile ? "100%" : 360} padding={0} hasDivider>
      <HStack gap={2} vAlign="center" hAlign="between" className={styles.panelHeading}>
        <Text as="h2" weight="bold">{panel === "Comments" ? "Comments" : "Version history"}</Text>
        <IconButton label="Close panel" icon={<X size={17} />} variant="ghost" size="sm" onClick={() => setPanel(null)} />
      </HStack>
      {panel === "Comments" ? (
        <CommentsPanel docId={docId} role={role} user={user} editor={editor} focusRequest={focusComment} selected={thread} onSelect={setThread} />
      ) : (
        <HistoryPanel docId={docId} role={role} editor={editor} previewHost={previewHost} />
      )}
    </LayoutPanel>
  );

  return (
    <>
      <style>{pageRule(pageSetup)}</style>
      <Layout
        height="fill"
        className={styles.workspace}
        header={<>
          <HStack as="header" className={styles.header} gap={3} wrap="wrap" vAlign="center">
            <IconButton label="Back to dashboard" tooltip="Back to dashboard" icon={<ArrowLeft size={18} />} variant="ghost" href="/" />
            <VStack className={styles.titleBlock}>
              <form onSubmit={rename}>
                <HStack gap={1} vAlign="center">
                  <TextInput
                    label="Document title"
                    isLabelHidden
                    size="md"
                    controlClassName={styles.title}
                    value={title}
                    onChange={(value) => { setTitle(value); setError(""); }}
                    isDisabled={!editable}
                    isReadOnly={renaming}
                    status={error ? { type: "error", message: error } : undefined}
                  />
                  {editable && title !== savedTitle && (
                    <Button label="Save title" type="submit" size="sm" isLoading={renaming} />
                  )}
                </HStack>
              </form>
              <HStack gap={2} vAlign="center" className={styles.meta}>
                <output aria-label="Document save status"><Text type="supporting">{statusLabels[status]}</Text></output>
                <Token label={roleLabels[role]} size="sm" />
              </HStack>
            </VStack>
            <HStack gap={2} wrap="wrap" vAlign="center" className={styles.actions}>
              <section ref={setPresenceHost} className={styles.presenceHost} />
              {role === "owner" && <Button label="Share" variant="primary" icon={<UserPlus size={16} />} size={size}
                isIconOnly={isMobile} tooltip={isMobile ? "Share" : undefined} onClick={() => setSharing(true)} />}
              <Button label="Export" variant="secondary" icon={<Download size={16} />} size={size} isIconOnly={isMobile}
                tooltip="Export Markdown" href={`${docPath}/export?format=md`} />
              <Button label="Export PDF" variant="secondary" icon={<FileText size={16} />} size={size} isIconOnly
                tooltip="Export PDF: choose Save as PDF in the print dialog" onClick={() => window.print()} />
              {editable && <Button label="Import" variant="secondary" icon={<FileUp size={16} />} size={size} isIconOnly
                tooltip="Import .txt, .md or .docx (max 2 MB) at the cursor" isDisabled={!editor} onClick={() => importInput.current?.click()} />}
              <input ref={importInput} type="file" hidden accept={IMPORT_EXTENSIONS.join(",")} onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                void importFile(file);
              }} />
              {importNote && <output aria-live="polite"><Text type="supporting">{importNote}</Text></output>}
              <Button label="Attachments" variant="secondary" icon={<Paperclip size={16} />} size={size} isIconOnly tooltip="Attachments" onClick={() => setAttaching(true)} />
              {([["Comments", MessageSquare], ["History", History]] as const).map(([name, Icon]) => (
                <ToggleButton key={name} label={name} icon={<Icon size={16} />} size={size} isIconOnly={isMobile}
                  isPressed={panel === name} onPressedChange={() => setPanel(panel === name ? null : name)} />
              ))}
              <Popover label="Page setup" alignment="end" content={
                <VStack gap={3}>
                  <Text weight="semibold">Page setup</Text>
                  <VStack gap={1}>
                    <Text type="supporting">Size</Text>
                    <ToggleButtonGroup label="Page size" size="sm" value={pageSetup.size}
                      onChange={(value) => value && changePageSetup({ ...pageSetup, size: value as PageSetup["size"] })}>
                      {pageSizes.map((name) => <ToggleButton key={name} value={name} label={name} />)}
                    </ToggleButtonGroup>
                  </VStack>
                  <VStack gap={1}>
                    <Text type="supporting">Orientation</Text>
                    <ToggleButtonGroup label="Orientation" size="sm" value={pageSetup.orientation}
                      onChange={(value) => value && changePageSetup({ ...pageSetup, orientation: value as PageSetup["orientation"] })}>
                      {orientations.map((name) => <ToggleButton key={name} value={name} label={name[0].toUpperCase() + name.slice(1)} />)}
                    </ToggleButtonGroup>
                  </VStack>
                </VStack>
              }>
                <Button label="Page setup" tooltip="Page setup" variant="secondary" icon={<FileCog size={16} />} size={size} isIconOnly />
              </Popover>
              <Button label="Print" tooltip="Print" variant="secondary" icon={<Printer size={16} />} size={size} isIconOnly
                onClick={() => window.print()} />
              <Button label="Watch demo" tooltip="Watch the walkthrough video" variant="secondary" icon={<Play size={16} />} size={size} isIconOnly
                href="/walkthrough.mp4" target="_blank" />
              <DashboardAccount user={user} />
            </HStack>
          </HStack>
          <section ref={setToolbarHost} className={styles.toolbarHost} aria-label="Editor controls" />
        </>}
        content={
          <LayoutContent role="main" padding={0}>
            <section className={styles.liveEditor} aria-label="Current document"
              data-page-size={pageSetup.size} data-orientation={pageSetup.orientation}>
              <CollabEditor docId={docId} user={user} role={role} onReady={setEditor} onStatus={setStatus}
                toolbarHost={toolbarHost} presenceHost={presenceHost} onComment={() => { setPanel("Comments"); setFocusComment((n) => n + 1); }}
                onThread={(id) => { setPanel("Comments"); setThread(id); }} />
            </section>
            <section ref={setPreviewHost} className={styles.previewHost} aria-label="Version preview" />
          </LayoutContent>
        }
        end={isMobile ? undefined : sidePanel}
        footer={isMobile ? sidePanel : undefined}
      />
      <AttachmentsDialog docId={docId} role={role} isOpen={attaching} onClose={() => setAttaching(false)} />
      {role === "owner" && <ShareDialog docId={docId} role={role} isOpen={sharing} onClose={() => setSharing(false)} />}
    </>
  );
}
