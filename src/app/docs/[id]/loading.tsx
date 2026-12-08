"use client";

import { Button } from "@astryxdesign/core/Button";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, Layout, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import { ArrowLeft, Bold, Download, FileCog, Heading1, Heading2, Heading3, History, Italic, List, ListOrdered, MessageSquare, Pilcrow, Printer, Redo2, Underline, Undo2, UserPlus } from "lucide-react";
import workspace from "@/components/doc/workspace.module.css";
import editor from "@/components/editor/editor.module.css";

const headerActions = [
  { label: "Share", Icon: UserPlus, variant: "primary" },
  { label: "Export", Icon: Download },
  { label: "Comments", Icon: MessageSquare },
  { label: "History", Icon: History },
] as const;
const formatGroups = [[Bold, Italic, Underline], [Heading1, Heading2, Heading3, Pilcrow], [List, ListOrdered], [Undo2, Redo2]];

export default function Loading() {
  const isMobile = useMediaQuery("(max-width: 48rem)");
  return (
    <Layout
      height="fill"
      className={workspace.workspace}
      header={
        <section inert aria-hidden="true">
          <HStack as="header" className={workspace.header} gap={3} wrap="wrap" vAlign="center">
            <Button label="Back to dashboard" variant="ghost" isIconOnly icon={<ArrowLeft size={18} />} isDisabled />
            <VStack className={workspace.titleBlock} gap={1}>
              <Skeleton width={isMobile ? "100%" : "24ch"} height="var(--spacing-6)" />
              <HStack className={workspace.meta} gap={2} vAlign="center">
                <Skeleton width="4ch" height="var(--spacing-3)" />
                <Skeleton width="5ch" height="var(--spacing-4)" radius="rounded" />
              </HStack>
            </VStack>
            <HStack className={workspace.actions} gap={2} wrap="wrap" vAlign="center">
              {headerActions.map(({ label, Icon, ...rest }) => (
                <Button key={label} label={label} variant={"variant" in rest ? rest.variant : "secondary"} icon={<Icon size={16} />}
                  size={isMobile ? "sm" : "md"} isIconOnly={isMobile} isDisabled />
              ))}
              {([["Page setup", FileCog], ["Print", Printer]] as const).map(([label, Icon]) => (
                <Button key={label} label={label} icon={<Icon size={16} />} size={isMobile ? "sm" : "md"} isIconOnly isDisabled />
              ))}
              <Skeleton width="var(--spacing-8)" height="var(--spacing-8)" radius="rounded" />
            </HStack>
          </HStack>
          <section className={workspace.toolbarHost}>
            <HStack className={editor.ribbon} vAlign="center" gap={2}>
              <Toolbar label="Document formatting" size="md" startContent={
                <HStack className={editor.groups} wrap="wrap" vAlign="center">
                  {formatGroups.map((group, index) => (
                    <HStack key={index} className={editor.group}>
                      {group.map((Icon, i) => (
                        <Button key={i} label={Icon.displayName ?? "Formatting"} variant="ghost" isIconOnly icon={<Icon />} isDisabled />
                      ))}
                    </HStack>
                  ))}
                </HStack>
              } endContent={<Button label="Comment" icon={<MessageSquare />} variant="ghost" size="sm" isDisabled />} />
            </HStack>
          </section>
        </section>
      }
      content={
        <LayoutContent role="main" padding={0}>
          <section className={workspace.liveEditor} data-page-size="A4" data-orientation="portrait">
            <VStack className={editor.canvas}>
              <article className={editor.sheet}>
                <VStack className="tiptap" gap={4} role="status">
                  <Text color="secondary">Opening document…</Text>
                  {["55%", "92%", "85%", "68%"].map((width, index) => (
                    <Skeleton key={width} width={width} height="var(--spacing-3)" index={index} />
                  ))}
                </VStack>
              </article>
            </VStack>
          </section>
        </LayoutContent>
      }
    />
  );
}
