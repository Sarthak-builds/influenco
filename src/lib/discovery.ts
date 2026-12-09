import type { DiscoveryProvider, RawProfile } from "./providers/types";
import { fit, type FitResult } from "./scoring";

export interface RankedCreator {
  profile: RawProfile;
  postCount: number;
  fit: FitResult;
}

export interface DiscoverOptions {
  postCap?: number;
  hydrateCap?: number;
  postsCap?: number; // creators to fetch recent posts for
  keywords?: string[];
  perCreatorBudgetCents?: number;
}

/** Collect by hashtag, dedupe by author, hydrate profiles and posts, score, rank (best first). */
export async function discover(
  provider: DiscoveryProvider,
  tags: string[],
  opts: DiscoverOptions = {},
): Promise<RankedCreator[]> {
  const found = await provider.searchByHashtag(tags, opts.postCap ?? 300);
  const counts = new Map<string, number>();
  for (const p of found) counts.set(p.username, (counts.get(p.username) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, opts.hydrateCap ?? 60);
  const profiles = await provider.getProfiles(top.map(([u]) => u));
  const byName = new Map(profiles.map((p) => [p.username, p]));
  const keywords = opts.keywords ?? tags;
  const budget = opts.perCreatorBudgetCents ?? 100_000;

  const hydrated = top
    .slice(0, opts.postsCap ?? 40)
    .flatMap(([u, n]) => (byName.has(u) ? [[byName.get(u)!, n] as const] : []));
  const ranked = await Promise.all(
    hydrated.map(async ([profile, postCount]) => {
      const posts = await provider.getPosts(profile.username, 12);
      return { profile, postCount, fit: fit({ profile, posts, keywords, perCreatorBudgetCents: budget }) };
    }),
  );
  return ranked.sort((a, b) => b.fit.score - a.fit.score);
}
