import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Suspense, type ReactNode } from "react";
import { Link } from "@astryxdesign/core/Link";
import { DemoAccounts, FeatureShowcase } from "@/components/auth/AuthFeatures";
import styles from "@/components/auth/auth.module.css";
import { isLocalAuth } from "@/lib/localAuth";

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
    header: styles.clerkHeader,
    main: styles.clerkMain,
    form: styles.clerkForm,
    footerAction: styles.clerkFooterAction,
    headerTitle: styles.clerkTitle,
    formFieldInput: styles.clerkInput,
    formButtonPrimary: styles.clerkPrimary,
  },
};

export function AuthFrame({ children, isSignup = false }: { children: ReactNode; isSignup?: boolean }) {
  return (
    <main className={styles.frame}>
      <FeatureShowcase />
      <VStack as="section" className={styles.authSide} aria-label="Docs account">
        <Suspense fallback={<Text role="status">Loading account form…</Text>}>
          {children}
        </Suspense>
        {/* Demo sign-in shows its own buttons; the copyable emails and password are for Clerk's form. */}
        {isLocalAuth() ? null : isSignup
          ? <Text>Trying the demo? The demo accounts already exist, so <Link href="/login" hasUnderline>sign in</Link> with one of them instead of signing up.</Text>
          : <DemoAccounts />}
      </VStack>
    </main>
  );
}
