import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Suspense, type ReactNode } from "react";

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <Center role="main" minHeight="100dvh" padding={6}>
      <VStack gap={4} hAlign="center" className="w-full max-w-sm">
        <Heading level={1}>Docs</Heading>
        <Suspense fallback={<Text>Loading account form…</Text>}>
          {children}
        </Suspense>
        <Card width="100%">
          <VStack gap={2}>
            <Heading level={2}>Demo accounts</Heading>
            <Text as="p">Sign in with any of these email addresses.</Text>
            <VStack gap={1}>
              {["alice", "bob", "carol"].map((name) => (
                <Text key={name} type="code">{name}+clerk_test@example.com</Text>
              ))}
            </VStack>
            <Text as="p">Password <Text type="code">DocsDemo2026!</Text></Text>
          </VStack>
        </Card>
      </VStack>
    </Center>
  );
}
