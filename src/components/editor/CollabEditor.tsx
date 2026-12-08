"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Banner } from "@astryxdesign/core/Banner";
import { Stack } from "@astryxdesign/core/Stack";
import { HocuspocusProvider, WebSocketStatus, type StatesArray } from "@hocuspocus/provider";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import Underline from "@tiptap/extension-underline";
import { Editor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { COLLAB_PATH, type Role, type User } from "@/lib/types";
import { EditorToolbar } from "./EditorToolbar";

type Status = "connecting" | "saved" | "saving" | "offline";

interface Props {
  docId: string;
  user: User;
  role: Role;
  onReady?: (editor: Editor) => void;
  onStatus?: (status: Status) => void;
}

export function CollabEditor(props: Props) {
  return <EditorSession key={JSON.stringify([props.docId, props.user.id])} {...props} />;
}

function EditorSession({ docId, user, role, onReady, onStatus }: Props) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [peers, setPeers] = useState<{ clientId: number; name: string; color: string }[]>([]);
  const [serverReadOnly, setServerReadOnly] = useState(false);
  const [denied, setDenied] = useState(false);
  const [status, setStatus] = useState<Status>("connecting");
  const editable = (role === "owner" || role === "editor") && !serverReadOnly && !denied;
  const canEdit = useEffectEvent(() => role === "owner" || role === "editor");
  const ready = useEffectEvent((instance: Editor) => onReady?.(instance));
  const reportStatus = useEffectEvent((state: Status) => onStatus?.(state));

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
      onAwarenessChange: ({ states }: { states: StatesArray }) => {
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

  return (
    <Stack gap={3} className="min-w-0">
      {peers.length > 0 && status !== "offline" && (
        <Stack direction="horizontal" wrap="wrap" gap={2} aria-label="Connected people" role="group">
          {peers.map(({ clientId, name, color }) => (
            <Avatar key={clientId} name={name} size="sm" status={
              <svg aria-hidden="true" viewBox="0 0 10 10" className="size-3">
                <circle cx="5" cy="5" r="4" fill={/^#[\da-f]{6}$/i.test(color) ? color : "currentColor"} />
              </svg>
            } />
          ))}
        </Stack>
      )}
      {denied ? <Banner status="error" title="You no longer have access to this document." /> :
        !editable && <Banner status="info" title="Read-only document" />}
      {!denied && !editor && status === "offline" && <Banner status="warning" title="Offline. Waiting to reconnect." />}
      {editable && editor && <EditorToolbar editor={editor} />}
      {editor && !denied && (
        <EditorContent editor={editor} className={[
          "mx-auto w-full max-w-3xl rounded-lg bg-(--color-background-surface) shadow-sm",
          "[&_.tiptap]:min-h-96 [&_.tiptap]:p-5 sm:[&_.tiptap]:p-10 [&_.tiptap]:leading-7 [&_.tiptap]:wrap-break-word",
          "[&_p+p]:mt-3 [&_h1]:mt-5 [&_h1]:text-3xl [&_h2]:mt-4 [&_h2]:text-2xl [&_h3]:mt-3 [&_h3]:text-xl",
          "[&_h1]:font-bold [&_h2]:font-semibold [&_h3]:font-semibold [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6",
          "[&_.collaboration-carets__caret]:relative [&_.collaboration-carets__caret]:border-l-2 [&_.collaboration-carets__caret]:pointer-events-none",
          "[&_.collaboration-carets__label]:absolute [&_.collaboration-carets__label]:bottom-full [&_.collaboration-carets__label]:left-0",
          "[&_.collaboration-carets__label]:rounded-t [&_.collaboration-carets__label]:px-1 [&_.collaboration-carets__label]:whitespace-nowrap",
          "[&_.collaboration-carets__label]:text-xs [&_.collaboration-carets__label]:text-white [&_.collaboration-carets__label]:select-none",
        ].join(" ")} />
      )}
    </Stack>
  );
}
