"use client";

import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useClipboard } from "@astryxdesign/core/hooks";
import styles from "./auth.module.css";

const demoEmails = ["alice", "bob", "carol"].map((name) => `${name}+clerk_test@example.com`);
const slides = [
  ["Write together.", "See every edit as your teammates type."],
  ["Discuss the details.", "Attach a conversation to the words that need it."],
  ["Revisit any draft.", "Compare snapshots and restore an earlier version."],
  ["Choose who can edit.", "Invite people to edit, comment, or read."],
];

function CopyValue({ value, password = false }: { value: string; password?: boolean }) {
  const { copy, isCopied } = useClipboard({ announce: "Copied to clipboard" });
  const [failed, setFailed] = useState(false);
  return <VStack gap={0}>
    <Button variant="ghost" size="sm" className={styles.copy} label={`Copy ${password ? "demo password" : value}`}
      onClick={async () => setFailed(!(await copy(value)))}>
      <HStack as="span" gap={2} vAlign="center" className={styles.copyContent}>
        {password && <Text type="supporting" color="secondary">Password</Text>}
        <Text type="code" className={styles.value}>{value}</Text>
        <Icon icon={isCopied ? "checkDouble" : "copy"} size="sm" />
      </HStack>
    </Button>
    {failed && <Text type="supporting" role="status">Select the value to copy it manually.</Text>}
  </VStack>;
}

export function DemoAccounts() {
  return <VStack as="section" gap={1} className={styles.demos} aria-label="Demo accounts">
    <Text weight="semibold" className={styles.demoTitle}>Demo accounts</Text>
    {demoEmails.map((email) => <CopyValue key={email} value={email} />)}
    <CopyValue value="DocsDemo2026!" password />
  </VStack>;
}

export function FeatureShowcase() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [canAnimate, setCanAnimate] = useState(false);
  useEffect(() => {
    const query = matchMedia("(min-width: 50rem) and (prefers-reduced-motion: no-preference)");
    const sync = () => setCanAnimate(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  const playing = canAnimate && !paused && !hover && !focus;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % slides.length), 6000);
    return () => clearInterval(timer);
  }, [playing]);

  return <aside className={styles.showcase} aria-label="Document features"
    data-playing={playing} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
    onFocus={() => setFocus(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false); }}>
    <VStack key={index} className={styles.scene} aria-hidden="true">
      <VStack className={styles.paper}>
        <HStack className={styles.paperBar} gap={2} vAlign="center">
          <i className={styles.file} /><Text type="supporting">Launch brief</Text>
          <HStack gap={0} className={styles.people}><b>A</b><b>B</b></HStack>
        </HStack>
        <VStack className={styles.paperBody} gap={3}>
          <Text type="supporting" className={styles.docMeta}>Product team</Text>
          <Text className={styles.paperTitle} weight="semibold">The launch plan</Text>
          {index === 0 && <VStack gap={3} className={styles.typing}>
            <HStack className={styles.typeRow}>
              <Text className={styles.typeLine}>Start with a shared draft.</Text>
              <HStack className={styles.caretAlice}><b>Alice</b></HStack>
            </HStack>
            <HStack className={styles.typeRow}>
              <Text className={styles.typeLine}>Give every idea a place.</Text>
              <HStack className={styles.caretBob}><b>Bob</b></HStack>
            </HStack>
          </VStack>}
          {index === 1 && <VStack gap={3}>
            <Text>Start with <mark className={styles.highlight}>a shared draft.</mark></Text>
            <VStack className={styles.annotation} gap={1}><Text weight="semibold">Alice</Text><Text>Should we include the launch date?</Text></VStack>
          </VStack>}
          {index === 2 && <VStack gap={2}>
            <Text type="supporting">Changes since the first draft</Text>
            <Text className={styles.removed}><del>Launch this week.</del></Text>
            <Text className={styles.added}><ins>Launch on Friday.</ins></Text>
          </VStack>}
          {index === 3 && <VStack gap={0}>
            {["Alice Chen", "Bob Ortiz", "Carol Diaz"].map((name, i) => <HStack key={name} className={styles.access} hAlign="between" vAlign="center">
              <Text>{name}</Text><Text type="supporting">{["Owner", "Can edit", "Can comment"][i]}</Text>
            </HStack>)}
          </VStack>}
        </VStack>
      </VStack>
    </VStack>
    <VStack className={styles.caption} gap={2}>
      <Text as="h2" className={styles.headline}>{slides[index][0]}</Text>
      <Text as="p" className={styles.detail}>{slides[index][1]}</Text>
    </VStack>
    <HStack gap={1} vAlign="center" className={styles.navigation}>
      {slides.map(([title], i) => <Button key={title} variant="ghost" size="sm" className={styles.dot}
        label={`Show feature: ${title}`} aria-current={i === index ? "true" : undefined} onClick={() => setIndex(i)}>
        <i aria-hidden="true" />
      </Button>)}
      {canAnimate && <Button label={paused ? "Play slideshow" : "Pause slideshow"} size="sm" variant="ghost"
        className={styles.playback} onClick={() => setPaused(!paused)}>
        <i className={paused ? styles.play : styles.pause} aria-hidden="true" />
      </Button>}
    </HStack>
  </aside>;
}
