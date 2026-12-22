import { beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { FixtureProvider } from "./providers/fixture";
import { completeRemoval, startRemoval, verifyRemoval } from "./removal";
import { cacheKey, executeRun, RunCapError, RUNS_PER_DAY, startRun } from "./run";

const db = new PrismaClient();
const params = { tags: ["fitness", "yoga"], keywords: ["yoga"] };

beforeEach(async () => {
  await db.removalRequest.deleteMany();
  await db.tombstone.deleteMany();
  await db.searchResult.deleteMany();
  await db.searchRun.deleteMany();
  await db.creatorPost.deleteMany();
  await db.creator.deleteMany();
});

describe("cacheKey", () => {
  it("ignores order, case and #, and changes with budget", () => {
    expect(cacheKey({ tags: ["Yoga", "#fitness"] })).toBe(cacheKey({ tags: ["fitness", "yoga"] }));
    expect(cacheKey({ tags: ["yoga"], perCreatorBudgetCents: 1 })).not.toBe(cacheKey({ tags: ["yoga"] }));
  });
});

describe("executeRun on fixtures", () => {
  it("completes with ranked results, progress 100 and recorded cost", async () => {
    const { runId } = await startRun(db, "a1", params);
    await executeRun(db, Object.assign(new FixtureProvider(), { spentCents: () => 5.4 }), runId);
    const run = await db.searchRun.findUniqueOrThrow({ where: { id: runId }, include: { results: true } });
    expect(run.status).toBe("done");
    expect(run.progress).toBe(100);
    expect(run.costCents).toBeGreaterThan(0);
    expect(run.results.length).toBeGreaterThan(5);
    const scores = run.results.map((r) => r.fitScore!).sort((a, b) => b - a);
    expect(scores[0]).toBeGreaterThanOrEqual(scores[scores.length - 1]);
  });

  it("records zero cost for free providers", async () => {
    const { runId } = await startRun(db, "a1", params);
    await executeRun(db, new FixtureProvider(), runId);
    expect((await db.searchRun.findUniqueOrThrow({ where: { id: runId } })).costCents).toBe(0);
  });

  it("skips tombstoned creators", async () => {
    const code = await startRemoval(db, "fitness_creator_1", "bio_code");
    const req = await db.removalRequest.findFirstOrThrow();
    await verifyRemoval(db, req.id, `bio ${code}`);
    await completeRemoval(db, req.id);
    const { runId } = await startRun(db, "a1", params);
    await executeRun(db, new FixtureProvider(), runId);
    const names = (await db.searchResult.findMany({ where: { searchRunId: runId }, include: { creator: true } })).map(
      (r) => r.creator.igUsername,
    );
    expect(names.length).toBeGreaterThan(5);
    expect(names).not.toContain("fitness_creator_1");
  });

  it("marks the run failed with the error when the provider throws", async () => {
    const { runId } = await startRun(db, "a1", params);
    const broken = new FixtureProvider();
    broken.searchByHashtag = async () => {
      throw new Error("boom");
    };
    await executeRun(db, broken, runId);
    const run = await db.searchRun.findUniqueOrThrow({ where: { id: runId } });
    expect(run.status).toBe("failed");
    expect(run.error).toBe("boom");
  });
});

describe("cache and daily cap", () => {
  it("returns a cached run within 7 days without using the cap", async () => {
    const first = await startRun(db, "a1", params);
    await executeRun(db, new FixtureProvider(), first.runId);
    const again = await startRun(db, "a1", params);
    expect(again).toEqual({ kind: "cached", runId: first.runId });
    expect(await db.searchRun.count()).toBe(1);
  });

  it("does not reuse a cache older than 7 days", async () => {
    const t0 = new Date("2026-12-01T10:00:00Z");
    const first = await startRun(db, "a1", params, t0);
    await executeRun(db, new FixtureProvider(), first.runId);
    const later = await startRun(db, "a1", params, new Date("2026-12-09T10:00:00Z"));
    expect(later.kind).toBe("started");
  });

  it("refuses the 4th uncached run in a day with a clear message, but allows it the next day", async () => {
    const day = new Date("2026-12-10T08:00:00Z");
    for (let i = 0; i < RUNS_PER_DAY; i++) await startRun(db, "a1", { tags: [`t${i}`] }, day);
    await expect(startRun(db, "a1", { tags: ["t9"] }, day)).rejects.toThrow(RunCapError);
    await expect(startRun(db, "a1", { tags: ["t9"] }, day)).rejects.toThrow(/3 discovery runs/);
    await expect(startRun(db, "a1", { tags: ["t9"] }, new Date("2026-12-11T00:01:00Z"))).resolves.toMatchObject({
      kind: "started",
    });
  });

  it("counts the cap per account", async () => {
    const day = new Date("2026-12-10T08:00:00Z");
    for (let i = 0; i < RUNS_PER_DAY; i++) await startRun(db, "a1", { tags: [`t${i}`] }, day);
    await expect(startRun(db, "a2", { tags: ["x"] }, day)).resolves.toMatchObject({ kind: "started" });
  });
});
