import type { DiscoveryProvider, RawProfile } from "./providers/types";

export interface CandidateCreator {
  profile: RawProfile;
  postCount: number;
}

/**
 * Walking-skeleton pipeline: collect by hashtag, dedupe by author, hydrate profiles.
 * Unranked on purpose; scoring arrives in a later ticket.
 */
export async function discover(
  provider: DiscoveryProvider,
  tags: string[],
  opts: { postCap?: number; hydrateCap?: number } = {},
): Promise<CandidateCreator[]> {
  const posts = await provider.searchByHashtag(tags, opts.postCap ?? 300);
  const counts = new Map<string, number>();
  for (const p of posts) counts.set(p.username, (counts.get(p.username) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, opts.hydrateCap ?? 60);
  const profiles = await provider.getProfiles(top.map(([u]) => u));
  const byName = new Map(profiles.map((p) => [p.username, p]));
  return top.flatMap(([u, n]) => (byName.has(u) ? [{ profile: byName.get(u)!, postCount: n }] : []));
}
