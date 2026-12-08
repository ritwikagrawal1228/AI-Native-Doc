import { describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "@/lib/auth";
import { DocError, getDoc } from "@/lib/docs";
import DocumentPage from "./page";

vi.mock("next/server", () => ({ connection: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/docs", { spy: true });
vi.mock("@/components/doc/DocumentWorkspace", () => ({ DocumentWorkspace: vi.fn() }));

const request = { params: Promise.resolve({ id: "private" }), searchParams: Promise.resolve({}) };
const user = { id: "reader", name: "Reader", email: "reader@example.com", color: "#777" };

describe("document page access", () => {
  it("redirects signed-out readers before querying the document", async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null);
    await expect(DocumentPage(request)).rejects.toMatchObject({ digest: expect.stringContaining("/login") });
    expect(getDoc).not.toHaveBeenCalled();
  });

  it("renders the same 404 as a missing document when the reader has no access", async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(user);
    vi.mocked(getDoc).mockRejectedValueOnce(new DocError(404, "Document not found"));
    await expect(DocumentPage(request)).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
    expect(getDoc).toHaveBeenCalledWith(user, "private");
  });

  it("propagates unexpected failures to the error boundary", async () => {
    const failure = new Error("Database unavailable");
    vi.mocked(getCurrentUser).mockResolvedValueOnce(user);
    vi.mocked(getDoc).mockRejectedValueOnce(failure);
    await expect(DocumentPage(request)).rejects.toBe(failure);
  });
});
