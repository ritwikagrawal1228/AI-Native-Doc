"use client";

import { Button } from "@astryxdesign/core/Button";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, Layout, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import { Bold, Heading1, Heading2, Heading3, Italic, List, ListOrdered, MessageSquare, Pilcrow, Redo2, Underline, Undo2 } from "lucide-react";
import workspace from "@/components/doc/workspace.module.css";
import editor from "@/components/editor/editor.module.css";

const formatGroups = [[Bold, Italic, Underline], [Heading1, Heading2, Heading3, Pilcrow], [List, ListOrdered], [Undo2, Redo2]];

export default function Loading() {
  const isMobile = useMediaQuery("(max-width: 48rem)");
  return (
    <Layout
      height="fill"
      className={workspace.workspace}
      header={
        <section inert aria-hidden="true">
          <HStack as="header" padding={4} gap={4} wrap="wrap" vAlign="center" hAlign="between">
            <Text type="large" weight="bold">Docs</Text>
            <HStack className="order-last min-w-0 basis-full sm:order-none sm:flex-1" wrap="wrap" vAlign="center">
              <HStack className={workspace.headerRow} gap={2} wrap="wrap" vAlign="center">
                <Text>Dashboard</Text>
                <Skeleton width={isMobile ? "100%" : "20ch"} height="var(--spacing-5)" />
                <Skeleton width="5ch" height="var(--spacing-5)" radius="rounded" />
                <Skeleton width="4ch" height="var(--spacing-3)" />
                <HStack className={workspace.actions} gap={1} wrap="wrap" vAlign="center">
                  {["Share", "Export Markdown", "Comments", "History"].map(label => (
                    <Button key={label} label={label} size={isMobile ? "sm" : "md"} isDisabled />
                  ))}
                </HStack>
              </HStack>
            </HStack>
            <HStack gap={2} vAlign="center">
              <Skeleton width="8ch" height="var(--spacing-4)" />
              <Skeleton width="var(--spacing-8)" height="var(--spacing-8)" radius="rounded" />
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
              <HStack className={editor.presence}>
                <Skeleton width="var(--spacing-8)" height="var(--spacing-8)" radius="rounded" />
              </HStack>
            </HStack>
          </section>
        </section>
      }
      content={
        <LayoutContent role="main" padding={0}>
          <section className={workspace.liveEditor}>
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
