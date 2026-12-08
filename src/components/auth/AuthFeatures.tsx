"use client";

import { useState } from "react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Link } from "@astryxdesign/core/Link";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useClipboard } from "@astryxdesign/core/hooks";
import styles from "./auth.module.css";

const demoAccounts = [
  { name: "Alice Chen", email: "alice+clerk_test@example.com" },
  { name: "Bob Ortiz", email: "bob+clerk_test@example.com" },
  { name: "Carol Diaz", email: "carol+clerk_test@example.com" },
];

function CopyValue({ value, name }: { value: string; name?: string }) {
  const { copy, isCopied } = useClipboard({ announce: "Copied to clipboard" });
  const [failed, setFailed] = useState(false);
  return (
    <VStack gap={0} className={styles.copyRow}>
      <Button variant="ghost" className={styles.copy} label={name ? `Copy ${value}` : "Copy demo password"}
        onClick={async () => setFailed(!(await copy(value)))}>
        <HStack as="span" gap={2} vAlign="center" className={styles.copyContent}>
          {name && <Avatar name={name} as="span" size={32} tooltip={false} />}
          <VStack as="span" hAlign="start" gap={0}>
            <Text weight="semibold">{name || "Shared password"}</Text>
            <Text type="supporting" className={styles.value}>{value}</Text>
          </VStack>
          <Icon icon={isCopied ? "checkDouble" : "copy"} size="sm" />
        </HStack>
      </Button>
      {failed && <Text type="supporting" role="status">Select the value to copy it manually.</Text>}
    </VStack>
  );
}

export function DemoAccounts() {
  return (
    <VStack as="section" gap={1} className={styles.demos} aria-label="Demo accounts">
      <Text as="h3" weight="semibold">Demo accounts</Text>
      {demoAccounts.map(({ name, email }) => <CopyValue key={email} name={name} value={email} />)}
      <CopyValue value="DocsDemo2026!" />
    </VStack>
  );
}

/** Demo sign-in (no Clerk keys, not production): one button per seeded person. */
export function LocalSignIn({ people }: { people: { key: string; name: string; email: string }[] }) {
  const [error, setError] = useState("");
  return (
    <VStack as="section" gap={2} className={styles.demos} aria-label="Demo sign-in">
      <Text as="h2" weight="semibold">Sign in to Docs</Text>
      <Text type="supporting">Local demo mode: no Clerk keys are set, so pick a person.</Text>
      {people.map(({ key, name, email }) => (
        <Button key={key} variant="ghost" className={styles.copy} label={`Continue as ${name.split(" ")[0]}`}
          clickAction={async () => {
            const res = await fetch("/api/local-auth", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ user: key }),
            });
            if (res.ok) window.location.assign("/");
            else setError("Sign in failed. Please try again.");
          }}>
          <HStack as="span" gap={2} vAlign="center" className={styles.copyContent}>
            <Avatar name={name} as="span" size={32} tooltip={false} />
            <VStack as="span" hAlign="start" gap={0}>
              <Text weight="semibold">{`Continue as ${name.split(" ")[0]}`}</Text>
              <Text type="supporting" className={styles.value}>{email}</Text>
            </VStack>
          </HStack>
        </Button>
      ))}
      {error && <Text type="supporting" role="status">{error}</Text>}
    </VStack>
  );
}

export function FeatureShowcase() {
  return (
    <VStack as="section" className={styles.art} aria-labelledby="auth-heading">
      <Link href="/" color="primary" className={styles.wordmark}>
        <svg viewBox="0 0 28 28" aria-hidden="true">
          <path d="M5 3h12l6 6v16H5z" fill="var(--color-background-cyan)" />
          <path d="M17 3v6h6" fill="var(--color-border-cyan)" />
          <path d="M9 14h10M9 18h10M9 22h6" fill="none" stroke="var(--color-text-cyan)" strokeWidth="2" strokeLinecap="round" />
        </svg>
        Docs
      </Link>
      <Text as="h1" id="auth-heading" className={styles.headline}>Write together, on one page.</Text>
      <Text as="p" className={styles.summary}>Live cursors, comment threads, roles for every person and a full version history with word-level diffs.</Text>
      <VStack className={styles.picture} vAlign="center">
        <svg viewBox="0 0 480 340" role="img" aria-label="A document page with two collaborators' cursors and a comment">
        <rect x="70" y="26" width="300" height="300" rx="4" fill="var(--color-overlay)"/>
        <rect x="60" y="16" width="300" height="300" rx="4" fill="var(--color-background-card)"/>
        <rect x="88" y="44" width="170" height="16" rx="3" fill="var(--color-text-primary)"/>
        <g fill="var(--color-border-emphasized)"><rect x="88" y="78" width="244" height="7" rx="3"/><rect x="88" y="94" width="230" height="7" rx="3"/><rect x="88" y="110" width="120" height="7" rx="3"/></g>
        <rect x="88" y="136" width="110" height="11" rx="3" fill="var(--color-text-primary)"/>
        <g fill="var(--color-border-emphasized)"><circle cx="94" cy="166" r="3"/><circle cx="94" cy="184" r="3"/><circle cx="94" cy="202" r="3"/><rect x="104" y="162" width="200" height="7" rx="3"/><rect x="104" y="180" width="170" height="7" rx="3"/><rect x="104" y="198" width="190" height="7" rx="3"/></g>
        <rect x="150" y="176" width="96" height="15" fill="var(--color-warning)" opacity=".35"/><rect x="150" y="190" width="96" height="2" fill="var(--color-text-orange)"/>
        <g fill="var(--color-border-emphasized)"><rect x="88" y="228" width="236" height="7" rx="3"/><rect x="88" y="244" width="210" height="7" rx="3"/><rect x="88" y="260" width="150" height="7" rx="3"/></g>
        <rect x="236" y="88" width="2.5" height="20" fill="var(--color-background-green)"/><rect x="236" y="74" width="34" height="15" rx="2" fill="var(--color-background-green)"/><text x="241" y="85" fontSize="10" fontFamily="var(--font-family-body)" fontWeight="600" fill="var(--color-text-green)">Bob</text>
        <rect x="200" y="240" width="2.5" height="20" fill="var(--color-background-purple)"/><rect x="200" y="226" width="40" height="15" rx="2" fill="var(--color-background-purple)"/><text x="205" y="237" fontSize="10" fontFamily="var(--font-family-body)" fontWeight="600" fill="var(--color-text-purple)">Carol</text>
        <rect x="300" y="150" width="160" height="88" rx="8" fill="var(--art-surface)" stroke="var(--color-border-blue)" strokeWidth="1.5"/>
        <circle cx="320" cy="172" r="10" fill="var(--color-background-orange)"/><text x="314" y="176" fontSize="9" fontFamily="var(--font-family-body)" fontWeight="700" fill="var(--color-text-orange)">AC</text>
        <rect x="338" y="166" width="70" height="7" rx="3" fill="var(--art-ink)"/>
        <rect x="314" y="192" width="132" height="6" rx="3" fill="var(--art-muted)"/><rect x="314" y="206" width="104" height="6" rx="3" fill="var(--art-muted)"/>
        <rect x="314" y="220" width="40" height="8" rx="3" fill="var(--color-border-blue)"/>
        <path d="M300 184 L246 184" stroke="var(--color-border-blue)" strokeWidth="1.5" strokeDasharray="3 3"/>
      </svg>
      </VStack>
    </VStack>
  );
}
