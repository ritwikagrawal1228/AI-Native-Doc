"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Banner } from "@astryxdesign/core/Banner";
import { Stack } from "@astryxdesign/core/Stack";
import { HocuspocusProvider, WebSocketStatus } from "@hocuspocus/provider";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import Underline from "@tiptap/extension-underline";
import { Editor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { COLLAB_PATH, type CommentThread, type Role, type User } from "@/lib/types";
import { usePanelData } from "@/components/panels/usePanelData";
import { createPortal } from "react-dom";
import { Button } from "@astryxdesign/core/Button";
import { MessageSquare } from "lucide-react";
import { CommentHighlights, setCommentThreads } from "./commentHighlights";
import { EditorToolbar } from "./EditorToolbar";
import styles from "./editor.module.css";

type Status = "connecting" | "saved" | "saving" | "offline";

interface Props {
  docId: string;
  user: User;
  role: Role;
  onComment?: () => void;
  onThread?: (id: string) => void;
  toolbarHost?: HTMLElement | null;
  presenceHost?: HTMLElement | null;
  onReady?: (editor: Editor) => void;
  onStatus?: (status: Status) => void;
}

export function CollabEditor(props: Props) {
  return <EditorSession key={JSON.stringify([props.docId, props.user.id])} {...props} />;
}

function EditorSession({ docId, user, role, onReady, onStatus, onComment, onThread, toolbarHost, presenceHost }: Props) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [peers, setPeers] = useState<{ clientId: number; name: string; color: string }[]>([]);
  const [serverReadOnly, setServerReadOnly] = useState(false);
  const [denied, setDenied] = useState(false);
  const [status, setStatus] = useState<Status>("connecting");
  const editable = (role === "owner" || role === "editor") && !serverReadOnly && !denied;
  const canEdit = useEffectEvent(() => role === "owner" || role === "editor");
  const ready = useEffectEvent((instance: Editor) => onReady?.(instance));
  const reportStatus = useEffectEvent((state: Status) => onStatus?.(state));
  const threadClicked = useEffectEvent((id: string) => onThread?.(id));
  const { data: comments } = usePanelData<{ threads: CommentThread[] }>(`/api/docs/${encodeURIComponent(docId)}/comments`, 5000);

  useEffect(() => {
    let instance: Editor | undefined;
    let active = true;
    let lastStatus: Status;
    function report(state: Status) {
      if (!active || state === lastStatus) return;
      lastStatus = state;
      setStatus(state);
      reportStatus(state);
    }

    report("connecting");
    const provider = new HocuspocusProvider({
      url: `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${COLLAB_PATH}`,
      name: docId,
      onStatus: ({ status }) => report(status === WebSocketStatus.Disconnected ? "offline" : "connecting"),
      onClose: () => report("offline"),
      onAuthenticationFailed: () => {
        setDenied(true);
        report("offline");
      },
      onAuthenticated: ({ scope }) => {
        setDenied(false);
        setServerReadOnly(scope === "readonly");
      },
      onSynced: () => {
        if (!active) return;
        if (!instance) {
          instance = new Editor({
            editable: canEdit() && provider.authorizedScope !== "readonly",
            extensions: [
              StarterKit.configure({ undoRedo: false, underline: false }),
              Underline,
              Collaboration.configure({ document: provider.document }),
              CollaborationCaret.configure({ provider, user: { name: user.name, color: user.color } }),
              CommentHighlights.configure({ onSelect: threadClicked }),
            ],
            editorProps: { attributes: { "aria-label": "Document body", "aria-multiline": "true" } },
          });
          setEditor(instance);
          ready(instance);
        }
        report(provider.hasUnsyncedChanges ? "saving" : "saved");
      },
      onUnsyncedChanges: ({ number }) => {
        if (provider.synced && provider.isAuthenticated) report(number ? "saving" : "saved");
      },
      onAwarenessChange: ({ states }) => {
        if (!active) return;
        setPeers(states.flatMap(({ clientId, user }) => typeof user?.name === "string" && typeof user.color === "string"
          ? [{ clientId, name: user.name, color: user.color }] : []));
      },
    });
    return () => {
      active = false;
      instance?.destroy();
      provider.destroy();
      provider.document.destroy();
    };
  }, [docId, user.name, user.color]);

  useEffect(() => {
    editor?.setEditable(editable, false);
  }, [editor, editable]);
  useEffect(() => { if (editor && comments) setCommentThreads(editor, comments.threads); }, [editor, comments]);

  const showPeers = peers.length > 0 && status !== "offline" && !denied;
  const presence = showPeers && (
    <Stack direction="horizontal" wrap="wrap" gap={2} className={styles.presence} aria-label="Connected people" role="group">
      {peers.map(({ clientId, name, color }) => (
        <Avatar key={clientId} name={name} size="sm" status={
          <svg aria-hidden="true" viewBox="0 0 10 10" className="size-3">
            <circle cx="5" cy="5" r="4" fill={/^#[\da-f]{6}$/i.test(color) ? color : "currentColor"} />
          </svg>
        } />
      ))}
    </Stack>
  );
  const ribbon = ((editor && (editable || (role === "commenter" && onComment))) || (showPeers && !presenceHost)) && !denied && (
    <Stack direction="horizontal" vAlign="center" gap={2} className={styles.ribbon}>
          {editable && editor && <EditorToolbar editor={editor} onComment={onComment} />}
          {!editable && role === "commenter" && onComment && editor &&
            <Button label="Comment" aria-label="Comment" size="sm" icon={<MessageSquare size={16} />} variant="ghost" onClick={onComment} />}
          {!presenceHost && presence}
        </Stack>
  );
  return (
    <Stack className={styles.canvas}>
      {toolbarHost ? createPortal(ribbon, toolbarHost) : ribbon}
      {presenceHost && presence && createPortal(presence, presenceHost)}
      {denied ? <Banner status="error" title="You no longer have access to this document." /> :
        !editable && <Banner status="info" title="Read-only document" />}
      {!denied && !editor && status === "offline" && <Banner status="warning" title="Offline. Waiting to reconnect." />}
      {editor && !denied && (
        <EditorContent editor={editor} className={styles.sheet} />
      )}
    </Stack>
  );
}
