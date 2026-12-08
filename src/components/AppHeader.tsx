import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { FileText } from "lucide-react";
import styles from "./dashboard/dashboard.module.css";
import { Text } from "@astryxdesign/core/Text";
import { UserButton } from "@clerk/nextjs";
import { Suspense, type ReactNode } from "react";
import { ThemeSwitcher } from "@/theme-provider";
import type { User } from "@/lib/types";

export function AppHeader({ user, children, search }: { user: User; children?: ReactNode; search?: ReactNode }) {
  if (search) {
    return (
      <HStack as="header" className={styles.header} gap={3} wrap="wrap" vAlign="center">
        <Link href="/" color="inherit" label="Docs home">
          <HStack gap={2} vAlign="center" className={styles.brand}><FileText aria-hidden="true" />Docs</HStack>
        </Link>
        {search}
        <HStack className={styles.account} gap={2} vAlign="center">
          <ThemeSwitcher />
          <Suspense><UserButton /></Suspense>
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
        <Text type="label">{user.name}</Text>
        <ThemeSwitcher />
        <Suspense><UserButton /></Suspense>
      </HStack>
    </HStack>
  );
}
