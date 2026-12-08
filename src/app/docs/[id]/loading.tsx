import { LayoutContent } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";

export default function Loading() {
  return (
    <LayoutContent role="status" padding={4}>
      <Text>Opening document…</Text>
    </LayoutContent>
  );
}
