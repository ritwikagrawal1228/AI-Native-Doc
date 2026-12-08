import { Center } from "@astryxdesign/core/Center";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

export default function NotFound() {
  return (
    <Center role="main" minHeight="100dvh" padding={6}>
      <VStack hAlign="start" gap={4}>
        <Heading level={1}>Page not found</Heading>
        <Text as="p">Check the link or open a document from your dashboard.</Text>
        <Link href="/" hasUnderline>Go to my documents</Link>
      </VStack>
    </Center>
  );
}
