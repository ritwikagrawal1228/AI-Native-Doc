"use client";

import { Button } from "@astryxdesign/core/Button";
import { Stack } from "@astryxdesign/core/Stack";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import { useEditorState, type Editor } from "@tiptap/react";

export function EditorToolbar({ editor }: { editor: Editor }) {
  useEditorState({ editor, selector: ({ transactionNumber }) => transactionNumber });
  const command = () => editor.chain().focus();
  const formats = [
    { label: "Bold", text: <strong>B</strong>, active: editor.isActive("bold"), run: () => command().toggleBold().run() },
    { label: "Italic", text: <em>I</em>, active: editor.isActive("italic"), run: () => command().toggleItalic().run() },
    { label: "Underline", text: <u>U</u>, active: editor.isActive("underline"), run: () => command().toggleUnderline().run() },
    ...([1, 2, 3] as const).map((level) => ({
      label: `Heading ${level}`, text: `H${level}`, active: editor.isActive("heading", { level }),
      run: () => command().toggleHeading({ level }).run(),
    })),
    { label: "Paragraph", text: "¶", active: editor.isActive("paragraph"), run: () => command().setParagraph().run() },
    { label: "Bullet list", text: "Bullets", active: editor.isActive("bulletList"), run: () => command().toggleBulletList().run() },
    { label: "Numbered list", text: "Numbers", active: editor.isActive("orderedList"), run: () => command().toggleOrderedList().run() },
  ];

  return (
    <Toolbar label="Document formatting" size="sm" dividers={["bottom"]} startContent={
      <Stack direction="horizontal" wrap="wrap" gap={0.5}>
        {formats.map(({ label, text, active, run }) => (
          <ToggleButton key={label} label={label} aria-label={label} tooltip={label}
            isPressed={active} onPressedChange={run}>
            {text}
          </ToggleButton>
        ))}
        <Button label="Undo" aria-label="Undo" variant="ghost" isDisabled={!editor.can().undo()} onClick={() => command().undo().run()} />
        <Button label="Redo" aria-label="Redo" variant="ghost" isDisabled={!editor.can().redo()} onClick={() => command().redo().run()} />
      </Stack>
    } />
  );
}
