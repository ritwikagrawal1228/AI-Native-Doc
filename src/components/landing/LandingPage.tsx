// Adapted from Astryx's centered-hero template.
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, Layout, LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Link } from "@astryxdesign/core/Link";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Play } from "lucide-react";
import { LandingDemos } from "./LandingDemos";
import styles from "./landing.module.css";

const features = [
  ["Co-edit in real time", "Write in the same document and see who’s there and where they’re typing."],
  ["Comment on a passage", "Select a line, start a thread, and resolve it when the wording is right."],
  ["Restore a version", "Save a snapshot of your draft and bring back an earlier version when you need it."],
  ["Share by role", "The owner chooses who can work on the document. Invite an editor, commenter, or viewer."],
  ["Bring your own draft", "Import .txt, .md, or .docx files. Export your finished document as Markdown."],
];

const steps = [
  ["Start a draft", "Create a document or upload one you’ve already started."],
  ["Invite your team", "Share it by email and choose each person’s access."],
  ["Write together", "Follow each other’s cursors as the draft takes shape."],
];

export function LandingPage() {
  return (
    <Layout height="auto" contentWidth={1200}>
      <LayoutContent padding={6}>
        <VStack gap={10} className={styles.frame}>
          <HStack as="header" hAlign="between" vAlign="center">
            <Link href="/" type="large" weight="semibold" color="primary">Docs</Link>
            <HStack as="nav" gap={2} aria-label="Account">
              <Button label="Watch demo" href="#walkthrough" variant="secondary" icon={<Play size={16} />} />
              <Button label="Sign in" href="/login" variant="ghost" />
              <Button label="Get started" href="/signup" variant="primary" />
            </HStack>
          </HStack>

          <VStack as="main" gap={10}>
            <VStack as="section" gap={6} hAlign="center" className={styles.hero}>
              <VStack gap={3} hAlign="center">
                <Heading level={1} justify="center" className={styles.headline}>
                  Write together.<br /><em>In real time.</em>
                </Heading>
                <Text as="p" type="large" color="secondary" justify="center">
                  Draft, discuss, and revise in one shared document, right down to the last word.
                </Text>
              </VStack>
              <HStack gap={3} hAlign="center" wrap="wrap">
                <Button label="Try the demo" href="/login" variant="primary" />
                <Button label="See how it works" href="#how-it-works" />
              </HStack>
            </VStack>

            <VStack as="section" gap={3} id="walkthrough" aria-labelledby="walkthrough-title">
              <Heading level={2} id="walkthrough-title">Watch the 78-second walkthrough</Heading>
              <video className={styles.video} src="/walkthrough.mp4" poster="/walkthrough-poster.jpg" controls preload="metadata" playsInline
                aria-label="Walkthrough video of Docs: editing, co-editing, sharing, comments, history and themes" />
            </VStack>

            <VStack as="figure" className={styles.preview} role="img"
              aria-label="Example shared document with Mira and Noah editing different passages.">
              <VStack gap={0} className={styles.paper}>
                <HStack hAlign="between" vAlign="center" gap={2} className={styles.documentBar}>
                  <Text weight="semibold">Field notes.md</Text>
                  <Text type="supporting" color="secondary">2 people editing</Text>
                </HStack>
                <VStack gap={4} className={styles.documentBody}>
                  <Text type="code" color="secondary">Editorial brief</Text>
                  <Heading level={2} className={styles.documentTitle}>Notes from the field</Heading>
                  <Text as="p" type="large">
                    Our next issue begins <mark className={styles.mira} data-author="Mira">outside the office</mark>.
                  </Text>
                  <Text as="p" type="large">
                    Collect the small details that make <mark className={styles.noah} data-author="Noah">a place familiar</mark>.
                  </Text>
                </VStack>
              </VStack>
            </VStack>

            <VStack as="section" gap={5} className={styles.section}>
              <Heading level={2}>Inside the document</Heading>
              <Grid columns={{ minWidth: 240, max: 3 }} gap={6}>
                {features.map(([title, description]) => (
                  <VStack key={title} gap={2} className={styles.feature}>
                    <Heading level={3}>{title}</Heading>
                    <Text as="p" color="secondary">{description}</Text>
                  </VStack>
                ))}
              </Grid>
            </VStack>

            <LandingDemos />

            <VStack as="section" gap={5} className={styles.section}>
              <Heading id="how-it-works" level={2}>How it works</Heading>
              <Grid columns={{ minWidth: 210, max: 3 }} gap={6}>
                {steps.map(([title, description], index) => (
                  <VStack key={title} gap={2}>
                    <Heading level={3}>{index + 1}. {title}</Heading>
                    <Text as="p" color="secondary">{description}</Text>
                  </VStack>
                ))}
              </Grid>
            </VStack>
          </VStack>

          <VStack as="footer" gap={4} paddingBlockEnd={4}>
            <Divider />
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
              <Text weight="semibold">Docs</Text>
              <Link href="/login">Sign in</Link>
            </HStack>
          </VStack>
        </VStack>
      </LayoutContent>
    </Layout>
  );
}
