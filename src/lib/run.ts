import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { DiscoveryProvider, RawPost, RawProfile } from "./providers/types";
import { fit } from "./scoring";
import { filterTombstoned } from "./removal";

export const RUNS_PER_DAY = 3;
export const CACHE_DAYS = 7;
const BATCH = 10; // creators scored per batch; results stream in after each batch

export interface RunParams {
  tags: string[];
  keywords?: string[];
  perCreatorBudgetCents?: number;
  filters?: Record<string, string | number>;
}

export interface Costs {
  profileCents: number; // per profile fetched
  postCents: number; // per post fetched
}
/** Published Monid rates: ~$0.0016 per profile, ~$0.001 per post. Fixtures are free. */
export const MONID_COSTS: Costs = { profileCents: 0.16, postCents: 0.1 };
export const FREE_COSTS: Costs = { profileCents: 0, postCents: 0 };

export class RunCapError extends Error {
  constructor() {
    super(`You have used your ${RUNS_PER_DAY} discovery runs for today. Try again tomorrow.`);
  }
}

const norm = (xs: string[] = []) => [...new Set(xs.map((x) => x.replace(/^#/, "").trim().toLowerCase()))].sort();

export function cacheKey(p: RunParams): string {
  const body = JSON.stringify({
    t: norm(p.tags),
    k: norm(p.keywords ?? p.tags),
    b: p.perCreatorBudgetCents ?? null,
    f: Object.entries(p.filters ?? {}).sort(),
  });
  return createHash("sha256").update(body).digest("hex");
}

const startOfUtcDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

export type StartResult = { kind: "cached" | "started"; runId: string };

/**
 * Starts a Discovery Run. A fresh cached run (7 days) is returned without using the daily cap.
 * Otherwise the run is created queued; call executeRun to do the work.
 */
export async function startRun(
  db: PrismaClient,
  accountId: string,
  params: RunParams,
  now = new Date(),
): Promise<StartResult> {
  const key = cacheKey(params);
  const since = new Date(now.getTime() - CACHE_DAYS * 86_400_000);
  const cached = await db.searchRun.findFirst({
    where: { cacheKey: key, status: "done", createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
  });
  if (cached) return { kind: "cached", runId: cached.id };

  const used = await db.searchRun.count({
    where: { accountId, createdAt: { gte: startOfUtcDay(now) } },
  });
  if (used >= RUNS_PER_DAY) throw new RunCapError();

  const run = await db.searchRun.create({
    data: { accountId, cacheKey: key, params: JSON.stringify(params), createdAt: now },
  });
  return { kind: "started", runId: run.id };
}

async function save(db: PrismaClient, runId: string, scored: Scored[]) {
  await db.searchResult.deleteMany({ where: { searchRunId: runId } });
  for (const s of scored) {
    const creator = await db.creator.upsert({
      where: { igUsername: s.profile.username },
      create: {
        igUsername: s.profile.username,
        bio: s.profile.bio,
        countryCode: s.profile.countryCode,
        language: s.profile.language,
        publicEmail: s.profile.publicEmail,
      },
      update: {},
    });
    await db.searchResult.create({
      data: {
        searchRunId: runId,
        creatorId: creator.id,
        fitScore: s.fit.score,
        reasons: JSON.stringify(s.fit.reasons),
        priceLow: s.fit.price.low,
        priceHigh: s.fit.price.high,
        details: JSON.stringify({
          band: s.fit.band,
          engagement: s.fit.engagement,
          flags: s.fit.flags,
          followers: s.profile.followers,
        }),
      },
    });
  }
}

type Scored = { profile: RawProfile; fit: ReturnType<typeof fit> };

/** Runs the pipeline, writing progress and the ranked-so-far results after every batch. */
export async function executeRun(
  db: PrismaClient,
  provider: DiscoveryProvider,
  runId: string,
  costs: Costs = FREE_COSTS,
): Promise<void> {
  const run = await db.searchRun.findUniqueOrThrow({ where: { id: runId } });
  const params = JSON.parse(run.params) as RunParams;
  const setStage = (stage: string, progress: number, extra: object = {}) =>
    db.searchRun.update({ where: { id: runId }, data: { stage, progress, status: "running", ...extra } });

  try {
    await setStage("collecting", 5);
    const found = await provider.searchByHashtag(params.tags, 300);
    const counts = new Map<string, number>();
    for (const p of found) counts.set(p.username, (counts.get(p.username) ?? 0) + 1);
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([u]) => u);
    // Removed creators are never ingested again (ADR 0012).
    const top = (await filterTombstoned(db, ranked)).slice(0, 60);

    await setStage("hydrating profiles", 20);
    const profiles = await provider.getProfiles(top);
    let profilesFetched = profiles.length;
    let postsFetched = 0;
    const order = top.filter((u) => profiles.some((p) => p.username === u)).slice(0, 40);
    const byName = new Map(profiles.map((p) => [p.username, p]));

    const keywords = params.keywords ?? params.tags;
    const budget = params.perCreatorBudgetCents ?? 100_000;
    const scored: Scored[] = [];

    for (let i = 0; i < order.length; i += BATCH) {
      const batch = order.slice(i, i + BATCH);
      const withPosts = await Promise.all(
        batch.map(async (u) => [byName.get(u)!, await provider.getPosts(u, 12)] as [RawProfile, RawPost[]]),
      );
      for (const [profile, posts] of withPosts) {
        postsFetched += posts.length;
        scored.push({ profile, fit: fit({ profile, posts, keywords, perCreatorBudgetCents: budget }) });
      }
      scored.sort((a, b) => b.fit.score - a.fit.score);
      await save(db, runId, scored);
      const pct = 20 + Math.round(((i + batch.length) / Math.max(order.length, 1)) * 75);
      await setStage("scoring", pct, {
        costCents: Math.ceil(profilesFetched * costs.profileCents + postsFetched * costs.postCents),
      });
    }

    await db.searchRun.update({
      where: { id: runId },
      data: {
        status: "done",
        stage: "done",
        progress: 100,
        costCents: Math.ceil(profilesFetched * costs.profileCents + postsFetched * costs.postCents),
      },
    });
  } catch (e) {
    await db.searchRun.update({
      where: { id: runId },
      data: { status: "failed", stage: "failed", error: e instanceof Error ? e.message : String(e) },
    });
  }
}
