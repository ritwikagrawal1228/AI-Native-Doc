import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // A Clerk key keeps the suite on the Clerk code path; localAuth.test.ts stubs the env itself.
  test: { environment: "node", env: { CLERK_SECRET_KEY: "sk_test_vitest" }, include: ["src/**/*.test.ts", "server/**/*.test.ts"] },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
