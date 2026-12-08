"use client";

import { useState, type FormEvent } from "react";
import type { Editor } from "@tiptap/react";
import { Button } from "@astryxdesign/core/Button";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, Layout, LayoutContent, LayoutPanel } from "@astryxdesign/core/Layout";
import { IconButton } from "@astryxdesign/core/IconButton";
import { X } from "lucide-react";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import styles from "./workspace.module.css";
import { Token } from "@astryxdesign/core/Token";
import { AppHeader } from "@/components/AppHeader";
import { CollabEditor } from "@/components/editor/CollabEditor";
import CommentsPanel from "@/components/panels/CommentsPanel";
import HistoryPanel from "@/components/panels/HistoryPanel";
import ShareDialog from "@/components/panels/ShareDialog";
import { api } from "@/lib/client";
import type { Doc, Role, User } from "@/lib/types";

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
  const [toolbarHost, setToolbarHost] = useState<HTMLElement | null>(null);
  const [previewHost, setPreviewHost] = useState<HTMLElement | null>(null);
  const [focusComment, setFocusComment] = useState(0);
  const [thread, setThread] = useState<string | null>(null);
  const [panel, setPanel] = useState<"Comments" | "History" | null>(null);
  const isMobile = useMediaQuery("(max-width: 768px)");
  const editable = role === "owner" || role === "editor";
  const docPath = `/api/docs/${encodeURIComponent(docId)}`;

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
      <Layout
        height="fill"
        className={styles.workspace}
        header={<>
          <AppHeader user={user}>
            <HStack className={styles.headerRow} gap={2} wrap="wrap" align="center">
              <Link href="/">Dashboard</Link>
              <form onSubmit={rename}>
                <HStack gap={1} wrap="wrap" align="center">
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
              <Token label={roleLabels[role]} />
              <output aria-label="Document save status"><Text type="supporting">{statusLabels[status]}</Text></output>
              <HStack gap={1} wrap="wrap" align="center" className={styles.actions}>
                {role === "owner" && <Button label="Share" variant="secondary" size={isMobile ? "sm" : "md"} onClick={() => setSharing(true)} />}
                <Button label="Export Markdown" variant="secondary" size={isMobile ? "sm" : "md"} href={`${docPath}/export?format=md`} />
                {(["Comments", "History"] as const).map((name) => (
                  <ToggleButton key={name} label={name} size={isMobile ? "sm" : "md"} isPressed={panel === name}
                    onPressedChange={() => setPanel(panel === name ? null : name)} />
                ))}
              </HStack>
            </HStack>
          </AppHeader>
          <section ref={setToolbarHost} className={styles.toolbarHost} aria-label="Editor controls" />
        </>}
        content={
          <LayoutContent role="main" padding={0}>
            <section className={styles.liveEditor} aria-label="Current document">
              <CollabEditor docId={docId} user={user} role={role} onReady={setEditor} onStatus={setStatus}
                toolbarHost={toolbarHost} onComment={() => { setPanel("Comments"); setFocusComment((n) => n + 1); }}
                onThread={(id) => { setPanel("Comments"); setThread(id); }} />
            </section>
            <section ref={setPreviewHost} className={styles.previewHost} aria-label="Version preview" />
          </LayoutContent>
        }
        end={isMobile ? undefined : sidePanel}
        footer={isMobile ? sidePanel : undefined}
      />
      {role === "owner" && <ShareDialog docId={docId} role={role} isOpen={sharing} onClose={() => setSharing(false)} />}
    </>
  );
}
