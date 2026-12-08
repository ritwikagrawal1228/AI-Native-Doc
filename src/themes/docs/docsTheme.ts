import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

const font = { family: "Inter", fallbacks: "system-ui, sans-serif" };

export const docsTheme = defineTheme({
  name: "docs",
  extends: neutralTheme,
  typography: { body: font, heading: font, code: font },
  tokens: {
    "--color-background-body": "var(--docs-paper, #fff)",
    "--color-background-card": "var(--docs-surface, #fff)",
    "--color-background-surface": "var(--docs-surface, #fff)",
    "--color-background-popover": "var(--docs-surface, #fff)",
    "--color-background-muted": "var(--docs-tint, #dceafd)",
    "--color-text-primary": "var(--docs-ink, #001d6b)",
    "--color-icon-primary": "var(--docs-ink, #001d6b)",
    "--color-text-secondary": "var(--docs-secondary, #364865)",
    "--color-text-accent": "var(--docs-accent, #1b3fa3)",
    "--color-icon-accent": "var(--docs-accent, #1b3fa3)",
    "--color-accent": "var(--docs-accent, #1b3fa3)",
    "--color-on-accent": "var(--docs-on-accent, #fff)",
    "--color-accent-muted": "var(--docs-tint, #dceafd)",
    "--focus-outline-color": "var(--docs-accent, #1b3fa3)",
    "--color-background-blue": "var(--docs-badge, #97c2f8)",
    "--color-text-blue": "var(--docs-ink, #001d6b)",
    "--spacing-4": "1.125rem",
    "--spacing-6": "1.75rem",
  },
  components: {
    button: {
      "variant:primary": {
        backgroundColor: "var(--color-text-primary)",
        color: "var(--color-on-accent)",
      },
    },
    badge: {
      "variant:neutral": {
        backgroundColor: "var(--color-background-blue)",
        color: "var(--color-text-blue)",
      },
    },
    item: {
      selected: { backgroundColor: "var(--color-accent-muted)" },
    },
  },
});
