// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { defaultPageSetup, loadPageSetup, pageRule, savePageSetup } from "./pageSetup";

describe("page setup", () => {
  beforeEach(() => localStorage.clear());

  it("turns size and orientation into one @page rule", () => {
    expect(pageRule(defaultPageSetup)).toBe("@page { size: A4 portrait; }");
    expect(pageRule({ size: "Letter", orientation: "landscape" })).toBe("@page { size: Letter landscape; }");
    expect(pageRule({ size: "Legal", orientation: "portrait" })).toBe("@page { size: Legal portrait; }");
  });

  it("remembers the choice per document", () => {
    savePageSetup("one", { size: "Legal", orientation: "landscape" });
    expect(loadPageSetup("one")).toEqual({ size: "Legal", orientation: "landscape" });
    expect(loadPageSetup("two")).toEqual(defaultPageSetup);
  });

  it("ignores corrupt or unknown saved values", () => {
    localStorage.setItem("page-setup:bad", "{not json");
    localStorage.setItem("page-setup:odd", JSON.stringify({ size: "toString", orientation: "portrait" }));
    expect(loadPageSetup("bad")).toEqual(defaultPageSetup);
    expect(loadPageSetup("odd")).toEqual(defaultPageSetup);
  });
});
