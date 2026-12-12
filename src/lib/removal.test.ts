import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Prisma, PrismaClient } from "@prisma/client";
import {
  completeRemoval,
  filterTombstoned,
  hashUsername,
  isTombstoned,
  purgeStaleUnclaimed,
  startRemoval,
  verifyRemoval,
} from "./removal";

let db: PrismaClient;
let tempDir: string;

type CreatorSeed = Partial<Omit<Prisma.CreatorUncheckedCreateInput, "igUsername">>;

async function seedCreator(username: string, data: CreatorSeed = {}) {
  return db.creator.create({ data: { igUsername: username, ...data } });
}

beforeAll(() => {
  tempDir = mkdtempSync(path.join(tmpdir(), "collabdesk-removal-"));
  const dbPath = path.join(tempDir, "test.db").replace(/\\/g, "/");
  const databaseUrl = `file:${dbPath}`;
  process.env.DATABASE_URL = databaseUrl;

  execFileSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["prisma", "db", "push", "--skip-generate", "--force-reset"],
    {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "pipe",
      shell: process.platform === "win32",
    },
  );

  db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
});

afterAll(async () => {
  await db.$disconnect();
  rmSync(tempDir, { recursive: true, force: true });
});

beforeEach(async () => {
  await db.removalRequest.deleteMany();
  await db.tombstone.deleteMany();
  await db.searchResult.deleteMany();
  await db.creatorPost.deleteMany();
  await db.creatorMetricsSnapshot.deleteMany();
  await db.creator.deleteMany();
  await db.searchRun.deleteMany();
});

describe("hashUsername", () => {
  it("returns a sha256 hash of the lowercased, trimmed username", () => {
    const hash = hashUsername("  Some_Creator  ");
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).toBe(hashUsername("some_creator"));
    expect(hash).not.toBe(hashUsername("another_creator"));
  });
});

describe("startRemoval", () => {
  it("creates a pending request and returns a verification code", async () => {
    const code = await startRemoval(db, "creator_one", "bio_code");

    expect(typeof code).toBe("string");
    expect(code.length).toBeGreaterThan(0);

    const request = await db.removalRequest.findFirst({ where: { username: "creator_one" } });
    expect(request).not.toBeNull();
    expect(request!.status).toBe("pending");
    expect(request!.verificationMethod).toBe("bio_code");
    expect(request!.code).toBe(code);
  });
});

describe("verifyRemoval", () => {
  it("verifies a bio_code request when the bio contains the code", async () => {
    const code = await startRemoval(db, "creator_two", "bio_code");
    const request = await db.removalRequest.findFirstOrThrow({ where: { username: "creator_two" } });

    expect(await verifyRemoval(db, request.id, `Hey! Removal code: ${code} — please remove me.`)).toBe(true);

    const verified = await db.removalRequest.findUniqueOrThrow({ where: { id: request.id } });
    expect(verified.status).toBe("verified");
    expect(verified.verifiedAt).not.toBeNull();
  });

  it("does not verify a bio_code request when the code is wrong", async () => {
    const code = await startRemoval(db, "creator_three", "bio_code");
    const request = await db.removalRequest.findFirstOrThrow({ where: { username: "creator_three" } });

    expect(await verifyRemoval(db, request.id, "I forgot the code")).toBe(false);

    const stillPending = await db.removalRequest.findUniqueOrThrow({ where: { id: request.id } });
    expect(stillPending.status).toBe("pending");
    expect(stillPending.verifiedAt).toBeNull();
    // The real code still works afterwards.
    expect(await verifyRemoval(db, request.id, code)).toBe(true);
  });

  it("verifies a business_email request only on an exact code match", async () => {
    const code = await startRemoval(db, "creator_four", "business_email");
    const request = await db.removalRequest.findFirstOrThrow({ where: { username: "creator_four" } });

    expect(await verifyRemoval(db, request.id, `prefix ${code} suffix`)).toBe(false);
    expect(await verifyRemoval(db, request.id, code)).toBe(true);
  });

  it("returns false for an unknown request", async () => {
    expect(await verifyRemoval(db, "does-not-exist", "123456")).toBe(false);
  });
});

describe("completeRemoval", () => {
  it("deletes the creator with their posts, snapshots and search results, and writes a hash-only tombstone", async () => {
    const creator = await seedCreator("Removed_Creator", { status: "unclaimed" });
    await db.creatorMetricsSnapshot.create({
      data: { creatorId: creator.id, followers: 1000, following: 10, posts: 5 },
    });
    await db.creatorPost.create({
      data: {
        creatorId: creator.id,
        igPostId: "post-1",
        caption: "hello",
        hashtags: "[]",
        likes: 1,
        comments: 0,
        mediaType: "image",
        postedAt: new Date("2026-01-01T00:00:00Z"),
      },
    });
    const run = await db.searchRun.create({ data: { params: "{}" } });
    await db.searchResult.create({
      data: { searchRunId: run.id, creatorId: creator.id, fitScore: 50, reasons: "[]" },
    });

    const code = await startRemoval(db, "Removed_Creator", "bio_code");
    const request = await db.removalRequest.findFirstOrThrow({ where: { username: "Removed_Creator" } });
    expect(await verifyRemoval(db, request.id, code)).toBe(true);

    expect(await completeRemoval(db, request.id)).toBe(true);

    expect(await db.creator.count()).toBe(0);
    expect(await db.creatorPost.count()).toBe(0);
    expect(await db.creatorMetricsSnapshot.count()).toBe(0);
    expect(await db.searchResult.count()).toBe(0);

    const tombstone = await db.tombstone.findFirstOrThrow();
    expect(tombstone.usernameHash).toBe(hashUsername("Removed_Creator"));
    expect(JSON.stringify(tombstone)).not.toContain("Removed_Creator");

    const completed = await db.removalRequest.findUniqueOrThrow({ where: { id: request.id } });
    expect(completed.status).toBe("completed");
  });

  it("refuses to complete a request that has not been verified", async () => {
    await seedCreator("still_here");
    const request = await db.removalRequest.create({
      data: { username: "still_here", verificationMethod: "bio_code", code: "abc" },
    });

    expect(await completeRemoval(db, request.id)).toBe(false);
    expect(await db.creator.count()).toBe(1);
    expect(await db.tombstone.count()).toBe(0);
  });

  it("tombstones an unknown creator so it cannot be ingested later", async () => {
    const code = await startRemoval(db, "never_scraped", "business_email");
    const request = await db.removalRequest.findFirstOrThrow({ where: { username: "never_scraped" } });
    await verifyRemoval(db, request.id, code);

    expect(await completeRemoval(db, request.id)).toBe(true);
    expect(await isTombstoned(db, "never_scraped")).toBe(true);
  });
});

describe("tombstones", () => {
  it("matches case-insensitively and trims the username", async () => {
    await db.tombstone.create({ data: { usernameHash: hashUsername("Removed_User") } });

    expect(await isTombstoned(db, "removed_user")).toBe(true);
    expect(await isTombstoned(db, "  REMOVED_USER  ")).toBe(true);
    expect(await isTombstoned(db, "someone_else")).toBe(false);
  });

  it("filterTombstoned drops removed accounts from ingestion while preserving order", async () => {
    await db.tombstone.create({ data: { usernameHash: hashUsername("gone") } });

    expect(await filterTombstoned(db, ["alice", "gone", "bob", "GONE"])).toEqual(["alice", "bob"]);
  });
});

describe("purgeStaleUnclaimed", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  const old = new Date("2026-01-01T00:00:00Z");
  const recent = new Date("2026-05-01T00:00:00Z");

  it("purges only unclaimed creators with no views for 90 days", async () => {
    const stale = await seedCreator("stale_unviewed", { status: "unclaimed", createdAt: old });
    await seedCreator("stale_viewed", { status: "unclaimed", createdAt: old, lastViewedAt: recent });
    await seedCreator("recent_unviewed", { status: "unclaimed", createdAt: recent });
    await seedCreator("stale_claimed", { status: "claimed", createdAt: old });
    await seedCreator("stale_verified", { status: "verified", createdAt: old });
    await seedCreator("stale_viewed_long_ago", {
      status: "unclaimed",
      createdAt: old,
      lastViewedAt: old,
    });

    await db.creatorPost.create({
      data: {
        creatorId: stale.id,
        igPostId: "stale-post",
        caption: "old",
        hashtags: "[]",
        likes: 0,
        comments: 0,
        mediaType: "image",
        postedAt: old,
      },
    });

    expect(await purgeStaleUnclaimed(db, now, 90)).toBe(2);

    const remaining = (await db.creator.findMany({ select: { igUsername: true } }))
      .map((c) => c.igUsername)
      .sort();
    expect(remaining).toEqual(["recent_unviewed", "stale_claimed", "stale_verified", "stale_viewed"]);
    expect(await db.creatorPost.count()).toBe(0);
  });

  it("does nothing when every creator is recent or viewed", async () => {
    await seedCreator("fresh", { status: "unclaimed", createdAt: recent });
    expect(await purgeStaleUnclaimed(db, now)).toBe(0);
    expect(await db.creator.count()).toBe(1);
  });
});
