import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { themeBootScript, themeMode, themeStorageKey } from "./preference";

it.each([null, "dark", "sepia", "light", "unknown"])(
  "selects the same mode before and after hydration for %s",
  (stored) => {
    const dataset: { docsMode?: string } = {};
    runInNewContext(themeBootScript, {
      document: { documentElement: { dataset } },
      localStorage: { getItem: (key: string) => key === themeStorageKey ? stored : null },
    });
    expect(dataset.docsMode ?? "light").toBe(themeMode(stored));
  },
);

it("keeps the default when storage is unavailable", () => {
  expect(() => runInNewContext(themeBootScript, {})).not.toThrow();
});
