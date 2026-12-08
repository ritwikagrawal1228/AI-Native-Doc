"use client";

import { Button } from "@astryxdesign/core/Button";
import { Stack } from "@astryxdesign/core/Stack";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import { useEditorState, type Editor } from "@tiptap/react";
import { Bold, Heading1, Heading2, Heading3, Italic, List, ListOrdered, MessageSquare, Pilcrow, Redo2, Underline, Undo2 } from "lucide-react";
import styles from "./editor.module.css";

export function EditorToolbar({ editor, onComment }: { editor: Editor; onComment?: () => void }) {
  useEditorState({ editor, selector: ({ transactionNumber }) => transactionNumber });
  const command = () => editor.chain().focus();
  const groups = [
    [
      { label: "Bold", Icon: Bold, active: editor.isActive("bold"), run: () => command().toggleBold().run() },
      { label: "Italic", Icon: Italic, active: editor.isActive("italic"), run: () => command().toggleItalic().run() },
      { label: "Underline", Icon: Underline, active: editor.isActive("underline"), run: () => command().toggleUnderline().run() },
    ],
    [
      ...([1, 2, 3] as const).map((level) => ({
        label: `Heading ${level}`, Icon: [Heading1, Heading2, Heading3][level - 1],
        active: editor.isActive("heading", { level }), run: () => command().toggleHeading({ level }).run(),
      })),
      { label: "Paragraph", Icon: Pilcrow, active: editor.isActive("paragraph"), run: () => command().setParagraph().run() },
    ],
    [
      { label: "Bullet list", Icon: List, active: editor.isActive("bulletList"), run: () => command().toggleBulletList().run() },
      { label: "Numbered list", Icon: ListOrdered, active: editor.isActive("orderedList"), run: () => command().toggleOrderedList().run() },
    ],
  ];

  return (
    <Toolbar label="Document formatting" size="md" startContent={
      <Stack direction="horizontal" wrap="wrap" vAlign="center" className={styles.groups}>
        {groups.map((group) => (
          <Stack direction="horizontal" key={group[0].label} className={styles.group}>
            {group.map(({ label, Icon, active, run }) => (
              <ToggleButton key={label} label={label} tooltip={label} aria-label={label} isIconOnly icon={<Icon />}
                isPressed={active} onPressedChange={run} />
            ))}
          </Stack>
        ))}
        <Stack direction="horizontal" className={styles.group}>
          <Button label="Undo" tooltip="Undo" aria-label="Undo" variant="ghost" isIconOnly icon={<Undo2 />} isDisabled={!editor.can().undo()} onClick={() => command().undo().run()} />
          <Button label="Redo" tooltip="Redo" aria-label="Redo" variant="ghost" isIconOnly icon={<Redo2 />} isDisabled={!editor.can().redo()} onClick={() => command().redo().run()} />
        </Stack>
      </Stack>
    } endContent={onComment && <Button label="Comment" aria-label="Comment" icon={<MessageSquare size={16} />} variant="ghost" size="sm" onClick={onComment} />} />
  );
}
