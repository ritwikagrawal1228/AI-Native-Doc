"use client";

import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { VStack } from "@astryxdesign/core/VStack";

export default function PageError({ retry }: { retry: () => void }) {
  return (
    <Center role="main" minHeight="100dvh" padding={6}>
      <VStack hAlign="start" gap={4}>
        <Heading level={1}>We couldn’t load this page</Heading>
        <Button label="Try again" variant="primary" onClick={retry} />
        <Link href="/" hasUnderline>Go to my documents</Link>
      </VStack>
    </Center>
  );
}
