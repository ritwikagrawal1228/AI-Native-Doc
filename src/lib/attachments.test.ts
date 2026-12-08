import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import { deleteAttachment, downloadAttachment, listAttachments, MAX_ATTACHMENT_BYTES, uploadAttachment } from "./attachments";
import { getDb, schema } from "./db";
import { createDoc, DocError, upsertShare } from "./docs";
import type { User } from "./types";

process.env.DATABASE_URL = `file:${path.join(mkdtempSync(path.join(tmpdir(), "attachments-test-")), "test.db")}`;

const mk = (id: string): User => ({ id, name: id, email: `${id}@test.local`, color: "#000000" });
const owner = mk("owner");
const viewer = mk("viewer");
const stranger = mk("stranger");

async function status(p: Promise<unknown>): Promise<number> {
  try {
    await p;
    return 200;
  } catch (e) {
    if (e instanceof DocError) return e.status;
    throw e;
  }
}

const file = (body: string | Uint8Array, name = "notes.txt", type = "text/plain") => new File([body as BlobPart], name, { type });

let docId: string;
let otherDocId: string;

beforeAll(async () => {
  const db = await getDb();
  await db.insert(schema.users).values([owner, viewer, stranger]);
  docId = (await createDoc(owner, { title: "Plan" })).id;
  otherDocId = (await createDoc(owner, { title: "Other" })).id;
  await upsertShare(owner, docId, { email: viewer.email, role: "viewer" });
});

describe("attachments", () => {
  test("upload, list, download round-trip", async () => {
    const up = await uploadAttachment(owner, docId, file("hello", "naïve \"report\".txt"));
    const list = await listAttachments(viewer, docId);
    expect(list.find((a) => a.id === up.id)).toMatchObject({ name: "naïve \"report\".txt", size: 5, mime: "text/plain", uploaderName: "owner" });
    expect(list[0]).not.toHaveProperty("data");
    const res = await downloadAttachment(viewer, docId, up.id);
    expect(await res.text()).toBe("hello");
    expect(res.headers.get("content-type")).toBe("text/plain");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-disposition")).toBe(
      `attachment; filename="na_ve _report_.txt"; filename*=UTF-8''${encodeURIComponent("naïve \"report\".txt")}`,
    );
  });

  test("unsafe mime types download as octet-stream", async () => {
    const up = await uploadAttachment(owner, docId, file("<script>alert(1)</script>", "x.html", "text/html"));
    expect((await downloadAttachment(owner, docId, up.id)).headers.get("content-type")).toBe("application/octet-stream");
  });

  test("a viewer cannot upload or delete", async () => {
    const up = await uploadAttachment(owner, docId, file("a"));
    expect(await status(uploadAttachment(viewer, docId, file("a")))).toBe(403);
    expect(await status(deleteAttachment(viewer, docId, up.id))).toBe(403);
    await deleteAttachment(owner, docId, up.id);
    expect(await status(downloadAttachment(owner, docId, up.id))).toBe(404);
  });

  test("a stranger gets 404", async () => {
    const up = await uploadAttachment(owner, docId, file("a"));
    expect(await status(listAttachments(stranger, docId))).toBe(404);
    expect(await status(downloadAttachment(stranger, docId, up.id))).toBe(404);
    expect(await status(uploadAttachment(stranger, docId, file("a")))).toBe(404);
    expect(await status(deleteAttachment(stranger, docId, up.id))).toBe(404);
  });

  test("empty, missing and oversized files are rejected", async () => {
    expect(await status(uploadAttachment(owner, docId, file("")))).toBe(400);
    expect(await status(uploadAttachment(owner, docId, null))).toBe(400);
    expect(await status(uploadAttachment(owner, docId, file(new Uint8Array(MAX_ATTACHMENT_BYTES + 1))))).toBe(413);
  });

  test("an attachment id from another document is not served", async () => {
    const other = await uploadAttachment(owner, otherDocId, file("secret"));
    // The viewer can read docId but not otherDocId; asking through docId must not reach the other file.
    expect(await status(downloadAttachment(viewer, docId, other.id))).toBe(404);
    expect(await status(deleteAttachment(owner, docId, other.id))).toBe(404);
    expect(await (await downloadAttachment(owner, otherDocId, other.id)).text()).toBe("secret");
  });
});
