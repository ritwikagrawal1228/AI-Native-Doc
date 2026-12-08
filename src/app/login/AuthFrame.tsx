import { Center } from "@astryxdesign/core/Center";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Suspense, type ReactNode } from "react";
import { DemoAccounts, FeatureShowcase } from "@/components/auth/AuthFeatures";
import styles from "@/components/auth/auth.module.css";

export const authAppearance = {
  variables: {
    colorPrimary: "var(--color-accent)",
    colorPrimaryForeground: "var(--color-on-accent)",
    colorBackground: "var(--color-background-card)",
    colorForeground: "var(--color-text-primary)",
    colorInput: "var(--color-background-surface)",
    colorInputForeground: "var(--color-text-primary)",
    colorBorder: "var(--color-border-control)",
    colorMuted: "var(--color-background-muted)",
    colorMutedForeground: "var(--color-text-secondary)",
    colorDanger: "var(--color-error)",
    fontFamily: "var(--font-family-body)",
  },
  elements: {
    rootBox: styles.clerkRoot,
    cardBox: styles.clerkBox,
    card: styles.clerkCard,
    footer: styles.clerkFooter,
  },
};

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <Center role="main" minHeight="100dvh" className={styles.page}>
      <section className={styles.frame} aria-label="Docs account">
        <VStack className={styles.authSide}>
          <Link href="/" color="primary" className={styles.wordmark}>Docs</Link>
          <Suspense fallback={<Text role="status">Loading account form…</Text>}>
            {children}
          </Suspense>
          <DemoAccounts />
        </VStack>
        <FeatureShowcase />
      </section>
    </Center>
  );
}
