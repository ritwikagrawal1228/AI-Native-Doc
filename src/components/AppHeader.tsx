"use client";

import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Popover } from "@astryxdesign/core/Popover";
import { VStack } from "@astryxdesign/core/VStack";
import { ChevronDown, FileText, Play } from "lucide-react";
import styles from "./dashboard/dashboard.module.css";
import { Text } from "@astryxdesign/core/Text";
import { UserButton, useClerk } from "@clerk/nextjs";
import { Suspense, useContext, useState, type ReactNode } from "react";
import { ThemeSwitcher } from "@/theme-provider";
import { LocalAuthContext } from "@/components/LocalAuthContext";
import type { User } from "@/lib/types";

// Demo sign-in has no ClerkProvider, so no Clerk hook may run: each mode gets its own component.
export function DashboardAccount({ user }: { user: User }) {
  return useContext(LocalAuthContext) ? <LocalAccount user={user} /> : <ClerkAccount user={user} />;
}

function ClerkAccount({ user }: { user: User }) {
  const clerk = useClerk();
  return (
    <AccountMenu user={user} onManage={() => clerk.openUserProfile()} signOut={async () => {
      // Hard navigation: Clerk's own client-side redirect could hang on the document page.
      const toLogin = () => window.location.assign("/login");
      await Promise.race([clerk.signOut(toLogin), new Promise((resolve) => setTimeout(resolve, 4000))]);
      toLogin();
    }} />
  );
}

function LocalAccount({ user }: { user: User }) {
  return (
    <AccountMenu user={user} signOut={async () => {
      const res = await fetch("/api/local-auth", { method: "DELETE" });
      if (!res.ok) throw new Error("Sign out failed");
      window.location.assign("/login");
    }} />
  );
}

function AccountMenu({ user, onManage, signOut }: { user: User; onManage?: () => void; signOut: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  return (
    <Popover alignment="end" isOpen={open} onOpenChange={setOpen} content={
      <VStack gap={2} padding={3}>
        <Text weight="semibold">{user.name}</Text>
        <Text type="supporting" color="secondary">{user.email}</Text>
        <ThemeSwitcher />
        {onManage && <Button label="Manage account" variant="ghost" onClick={() => {
          setOpen(false);
          onManage();
        }} />}
        <Button label="Sign out" variant="ghost" clickAction={async () => {
          try {
            await signOut();
          } catch {
            setError("Sign out failed. Please try again.");
          }
        }} />
        {error && <Text>{error}</Text>}
      </VStack>
    }>
      <Button label="Account menu" variant="ghost" className={styles.accountButton}>
        <HStack as="span" gap={1} vAlign="center">
          <Avatar name={user.name} size={28} className={styles.accountAvatar} />
          <ChevronDown size={16} aria-hidden="true" />
        </HStack>
      </Button>
    </Popover>
  );
}

export function AppHeader({ user, children, search }: { user: User; children?: ReactNode; search?: ReactNode }) {
  const local = useContext(LocalAuthContext);
  if (search) {
    return (
      <HStack as="header" className={styles.header} gap={3} wrap="wrap" vAlign="center">
        <Link href="/" color="inherit" label="Docs home">
          <HStack gap={2} vAlign="center" className={styles.brand}><FileText aria-hidden="true" />Docs</HStack>
        </Link>
        {search}
        <HStack className={styles.account} gap={2} vAlign="center">
          <Button label="Watch demo" href="/walkthrough.mp4" target="_blank" variant="ghost" className={styles.demoButton} icon={<Play size={16} />} />
          <DashboardAccount user={user} />
        </HStack>
      </HStack>
    );
  }
  return (
    <HStack as="header" padding={4} gap={4} wrap="wrap" vAlign="center" hAlign="between">
      <Link href="/" type="large" weight="bold" color="primary">Docs</Link>
      {children && (
        <HStack className="order-last min-w-0 basis-full sm:order-none sm:flex-1" wrap="wrap" vAlign="center">
          {children}
        </HStack>
      )}
      <HStack gap={2} vAlign="center">
        <Button label="Watch demo" href="/walkthrough.mp4" target="_blank" variant="secondary" icon={<Play size={16} />} />
        <Text type="label">{user.name}</Text>
        <ThemeSwitcher />
        {local ? <DashboardAccount user={user} /> : <Suspense><UserButton /></Suspense>}
      </HStack>
    </HStack>
  );
}
