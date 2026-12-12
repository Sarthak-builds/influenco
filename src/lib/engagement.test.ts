import { beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { invitedIds, inviteStats, joinWaitlist, requestInvite, setNote, shortlistedIds, toggleShortlist } from "./engagement";

const db = new PrismaClient();
let c1: string, c2: string, c3: string;

beforeEach(async () => {
  await db.inviteRequest.deleteMany();
  await db.shortlistItem.deleteMany();
  await db.shortlist.deleteMany();
  await db.waitlistEntry.deleteMany();
  await db.searchResult.deleteMany();
  await db.creator.deleteMany();
  c1 = (await db.creator.create({ data: { igUsername: "a", publicEmail: "a@x.com" } })).id;
  c2 = (await db.creator.create({ data: { igUsername: "b" } })).id;
  c3 = (await db.creator.create({ data: { igUsername: "c", publicEmail: "c@x.com" } })).id;
});

describe("shortlist", () => {
  it("toggles on and off and is per account", async () => {
    expect(await toggleShortlist(db, "acct1", c1)).toBe(true);
    expect([...(await shortlistedIds(db, "acct1"))]).toEqual([c1]);
    expect((await shortlistedIds(db, "acct2")).size).toBe(0);
    expect(await toggleShortlist(db, "acct1", c1)).toBe(false);
    expect((await shortlistedIds(db, "acct1")).size).toBe(0);
  });
  it("saves notes only for shortlisted creators and caps their length", async () => {
    expect(await setNote(db, "acct1", c1, "x")).toBe(false);
    await toggleShortlist(db, "acct1", c1);
    expect(await setNote(db, "acct1", c1, "n".repeat(900))).toBe(true);
    expect((await db.shortlistItem.findFirstOrThrow()).note).toHaveLength(500);
  });
});

describe("invites", () => {
  it("is idempotent and reports honest reachable counts", async () => {
    await requestInvite(db, "acct1", c1);
    await requestInvite(db, "acct1", c1);
    await requestInvite(db, "acct1", c2);
    await requestInvite(db, "acct1", c3);
    expect(await inviteStats(db, "acct1")).toEqual({ requests: 3, reachable: 2 });
    expect((await invitedIds(db, "acct1")).size).toBe(3);
    expect(await inviteStats(db, "acct2")).toEqual({ requests: 0, reachable: 0 });
  });
});

describe("joinWaitlist", () => {
  it("rejects bad emails", async () => {
    expect(await joinWaitlist(db, { email: "nope" })).toEqual({ ok: false, error: "Enter a valid email address" });
  });
  it("normalizes input and is idempotent per email", async () => {
    const a = await joinWaitlist(db, { email: " Me@Mail.COM ", handle: "@Jane_Fit", country: "in" });
    const b = await joinWaitlist(db, { email: "me@mail.com" });
    expect(a).toEqual({ ok: true, created: true });
    expect(b).toEqual({ ok: true, created: false });
    const row = await db.waitlistEntry.findFirstOrThrow();
    expect(row).toMatchObject({ email: "me@mail.com", handle: "jane_fit", country: "IN" });
  });
});
