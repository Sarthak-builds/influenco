import { beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { MemorySender, ResendSender } from "./email";
import { MAX_OPEN_REQUESTS_PER_HANDLE, startRemoval, TooManyRequestsError, isTombstoned } from "./removal";
import { adminConfirm, adminConfirmAndComplete, deliverEmailCode, expirePending, listOpenRequests, markViewed, runMaintenance } from "./removalOps";

const db = new PrismaClient();
const NOW = new Date("2026-12-12T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

beforeEach(async () => {
  await db.removalRequest.deleteMany();
  await db.tombstone.deleteMany();
  await db.searchResult.deleteMany();
  await db.creator.deleteMany();
});

describe("rate limit", () => {
  it("stops a handle from having more than the allowed open requests, case-insensitively", async () => {
    for (let i = 0; i < MAX_OPEN_REQUESTS_PER_HANDLE; i++) await startRemoval(db, i % 2 ? "Jane_Fit" : "jane_fit", "bio_code");
    await expect(startRemoval(db, "JANE_FIT", "bio_code")).rejects.toThrow(TooManyRequestsError);
    await expect(startRemoval(db, "someone_else", "bio_code")).resolves.toBeTypeOf("string");
  });
});

describe("expirePending", () => {
  it("expires only pending requests older than the TTL", async () => {
    await startRemoval(db, "old_one", "bio_code");
    await startRemoval(db, "new_one", "bio_code");
    await db.removalRequest.updateMany({ where: { username: "old_one" }, data: { createdAt: daysAgo(15) } });
    expect(await expirePending(db, NOW)).toBe(1);
    const rows = await db.removalRequest.findMany({ orderBy: { username: "asc" } });
    expect(rows.map((r) => [r.username, r.status])).toEqual([["new_one", "pending"], ["old_one", "expired"]]);
  });
});

describe("deliverEmailCode", () => {
  it("emails the creator's public email and not the requester, once", async () => {
    await db.creator.create({ data: { igUsername: "jane_fit", publicEmail: "jane@real.com" } });
    const code = await startRemoval(db, "Jane_Fit", "business_email");
    const id = (await db.removalRequest.findFirstOrThrow()).id;
    const sender = new MemorySender();
    expect(await deliverEmailCode(db, sender, id, NOW)).toBe(true);
    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0].to).toBe("jane@real.com");
    expect(sender.sent[0].text).toContain(code);
    expect(await deliverEmailCode(db, sender, id, NOW)).toBe(false); // not sent twice
    expect(sender.sent).toHaveLength(1);
  });
  it("sends nothing when there is no stored creator, no public email, or the method is bio_code", async () => {
    const sender = new MemorySender();
    await startRemoval(db, "ghost", "business_email");
    await db.creator.create({ data: { igUsername: "noemail" } });
    await startRemoval(db, "noemail", "business_email");
    await db.creator.create({ data: { igUsername: "viabio", publicEmail: "v@x.com" } });
    await startRemoval(db, "viabio", "bio_code");
    for (const r of await db.removalRequest.findMany()) expect(await deliverEmailCode(db, sender, r.id)).toBe(false);
    expect(sender.sent).toHaveLength(0);
  });
});

describe("admin flow", () => {
  it("confirms and completes a request, deleting the creator and leaving a tombstone", async () => {
    await db.creator.create({ data: { igUsername: "gone_soon" } });
    await startRemoval(db, "gone_soon", "bio_code");
    const id = (await db.removalRequest.findFirstOrThrow()).id;
    expect((await listOpenRequests(db)).map((r) => r.id)).toEqual([id]);
    expect(await adminConfirmAndComplete(db, id, NOW)).toBe(true);
    expect(await db.creator.count()).toBe(0);
    expect(await isTombstoned(db, "gone_soon")).toBe(true);
    expect(await listOpenRequests(db)).toHaveLength(0);
  });
  it("will not confirm an expired or unknown request", async () => {
    await startRemoval(db, "late", "bio_code");
    await db.removalRequest.updateMany({ data: { status: "expired" } });
    const id = (await db.removalRequest.findFirstOrThrow()).id;
    expect(await adminConfirm(db, id)).toBe(false);
    expect(await adminConfirm(db, "nope")).toBe(false);
  });
});

describe("view tracking and maintenance", () => {
  it("keeps a recently viewed unclaimed profile through the purge and removes an unviewed old one", async () => {
    const viewed = await db.creator.create({ data: { igUsername: "viewed", createdAt: daysAgo(200) } });
    await db.creator.create({ data: { igUsername: "ignored", createdAt: daysAgo(200) } });
    await markViewed(db, [viewed.id], daysAgo(10));
    const r = await runMaintenance(db, NOW);
    expect(r.purged).toBe(1);
    expect((await db.creator.findMany()).map((c) => c.igUsername)).toEqual(["viewed"]);
  });
  it("markViewed with no ids is a no-op", async () => {
    await expect(markViewed(db, [])).resolves.toBeUndefined();
  });
});

describe("ResendSender", () => {
  it("posts to Resend with the key and throws on failure", async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const ok = (async (url: string, init: RequestInit) => { seen = { url, init }; return new Response("{}"); }) as unknown as typeof fetch;
    await new ResendSender("k", "from@x.com", ok).send({ to: "a@b.com", subject: "s", text: "t" });
    expect(seen!.url).toBe("https://api.resend.com/emails");
    expect((seen!.init.headers as Record<string, string>).authorization).toBe("Bearer k");
    const bad = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
    await expect(new ResendSender("k", "f", bad).send({ to: "a@b.com", subject: "s", text: "t" })).rejects.toThrow("500");
  });
});
