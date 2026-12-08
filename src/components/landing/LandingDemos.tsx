import type { ReactNode } from "react";
import { FileDown, FileUp, MessageSquare, Palette, Paperclip, Printer } from "lucide-react";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";
import styles from "./landingDemos.module.css";

const extras = [
  [FileUp, "Import .txt, .md, .docx"],
  [Paperclip, "Attachments"],
  [FileDown, "Export Markdown or PDF"],
  [Printer, "Page setup and print"],
  [Palette, "Light, Dark and Sepia"],
] as const;

function Demo({ title, caption, children }: { title: string; caption: string; children: ReactNode }) {
  return (
    <VStack gap={3} className={styles.card}>
      <VStack as="figure" aria-hidden="true" className={styles.stage}>
        {children}
      </VStack>
      <Heading level={3}>{title}</Heading>
      <Text as="p" color="secondary">{caption}</Text>
    </VStack>
  );
}

export function LandingDemos() {
  return (
    <VStack as="section" gap={5} className={styles.section} aria-labelledby="see-it-working">
      <Heading id="see-it-working" level={2}>See it working</Heading>
      <Grid columns={{ minWidth: 240, max: 2 }} gap={6}>
        <Demo title="Real-time co-editing" caption="Two people type in the same paper and see each other’s cursors.">
          <VStack gap={3} className={styles.paper}>
            <HStack gap={1} hAlign="end">
              <Text className={`${styles.avatar} ${styles.alice}`}>A</Text>
              <Text className={`${styles.avatar} ${styles.bob}`}>B</Text>
            </HStack>
            <HStack gap={0} vAlign="center" className={styles.line}>
              <Text className={`${styles.typed} ${styles.typedA}`}>Our launch plan starts</Text>
              <Text className={`${styles.caret} ${styles.alice}`}>Alice</Text>
            </HStack>
            <HStack gap={0} vAlign="center" className={styles.line}>
              <Text className={`${styles.typed} ${styles.typedB}`}>Budget is due Friday</Text>
              <Text className={`${styles.caret} ${styles.bob}`}>Bob</Text>
            </HStack>
          </VStack>
        </Demo>

        <Demo title="Sharing with roles" caption="Pick who can view, comment or edit, or open it to anyone with the link.">
          <VStack gap={3} className={styles.paper}>
            <Text weight="semibold">Share “Launch plan”</Text>
            <HStack hAlign="between" vAlign="center" gap={2}>
              <Text>sam@example.com</Text>
              <Text className={styles.pill}>
                <Text className={`${styles.role} ${styles.role1}`}>View only</Text>
                <Text className={`${styles.role} ${styles.role2}`}>Can comment</Text>
                <Text className={`${styles.role} ${styles.role3}`}>Can edit</Text>
              </Text>
            </HStack>
            <HStack hAlign="between" vAlign="center" gap={2} className={styles.access}>
              <VStack gap={0}>
                <Text type="supporting" color="secondary">General access</Text>
                <Text>Anyone with the link</Text>
              </VStack>
              <Text className={styles.toggle}>{""}</Text>
            </HStack>
          </VStack>
        </Demo>

        <Demo title="Comments" caption="Highlight a phrase, start a thread, and reply beside the text.">
          <VStack gap={3} className={styles.paper}>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Text as="p">
                We ship in <mark className={styles.phrase}>early spring</mark> this year.
              </Text>
              <MessageSquare className={styles.commentIcon} />
            </HStack>
            <VStack gap={1} className={styles.bubble}>
              <Text type="supporting" weight="semibold">Alice</Text>
              <Text type="supporting">Can we name the exact week?</Text>
            </VStack>
          </VStack>
        </Demo>

        <Demo title="Version history" caption="Save a version, or let one save when you leave, and restore any of them.">
          <ul className={`${styles.paper} ${styles.versions}`}>
            <li className={`${styles.version} ${styles.newVersion}`}>
              <Text weight="semibold">Saved version</Text>
              <Text className={styles.restore}>Restore</Text>
            </li>
            <li className={styles.version}>
              <Text>Auto-saved on leaving</Text>
              <Text color="secondary">Restore</Text>
            </li>
            <li className={styles.version}>
              <Text>First draft</Text>
              <Text color="secondary">Restore</Text>
            </li>
          </ul>
        </Demo>
      </Grid>

      <ul className={styles.extras}>
        {extras.map(([Icon, label]) => (
          <li key={label} className={styles.extra}>
            <Icon className={styles.extraIcon} aria-hidden="true" />
            <Text>{label}</Text>
          </li>
        ))}
      </ul>
    </VStack>
  );
}
