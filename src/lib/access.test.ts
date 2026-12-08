import { expect, test } from "vitest";
import { can } from "./access";

test("role matrix", () => {
  expect(can("owner", "share")).toBe(true);
  expect(can("editor", "edit")).toBe(true);
  expect(can("editor", "share")).toBe(false);
  expect(can("commenter", "comment")).toBe(true);
  expect(can("commenter", "edit")).toBe(false);
  expect(can("viewer", "read")).toBe(true);
  expect(can("viewer", "comment")).toBe(false);
  expect(can(null, "read")).toBe(false);
});
