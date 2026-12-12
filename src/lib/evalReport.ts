import labelsJson from "../../eval/labels.json";
import queriesJson from "../../eval/queries.json";
import { discover } from "./discovery";
import { FixtureProvider } from "./providers/fixture";
import type { RawPost } from "./providers/types";

/**
 * Candidate pool that ignores the hashtag filter and returns every fixture creator, so wrong-niche
 * creators compete in the ranking. Without this the harness only ever ranks the right niche and
 * always scores 1.00 (it measures nothing).
 */
export class PooledFixtureProvider extends FixtureProvider {
  async searchByHashtag(_tags: string[], limit: number): Promise<RawPost[]> {
    const posts: RawPost[] = [];
    for (const niche of ["saas", "fitness", "consumer"])
      for (let k = 1; k <= 14; k++) posts.push(...(await this.getPosts(`${niche}_creator_${k}`, 12)));
    return posts.slice(0, limit);
  }
}

export type Label = "good" | "bad";

export interface LabeledCreator {
  username: string;
  niche: string;
  label: Label;
}

export interface EvalQuery {
  id: string;
  tags: string[];
  keywords: string[];
  goodNiche: string;
}

export interface HitRateResult {
  goodInTopK: number;
  totalGood: number;
  hitRate: number;
}

export interface QueryEval extends HitRateResult {
  query: EvalQuery;
  rankedUsernames: string[];
}

export interface EvalReport {
  queries: QueryEval[];
  overall: HitRateResult;
}

export const DEFAULT_K = 20;
export const HIT_RATE_THRESHOLD = 0.7;

/**
 * Share of a query's good creators that appear in the top `k` ranked usernames.
 * `hitRate = goodInTopK / min(k, totalGood)`, or 0 when there are no good labels.
 */
export function topKHitRate(
  rankedUsernames: string[],
  labels: Map<string, Label>,
  k: number = DEFAULT_K,
): HitRateResult {
  let totalGood = 0;
  for (const label of labels.values()) if (label === "good") totalGood++;

  const topK = rankedUsernames.slice(0, Math.max(0, k));
  const goodInTopK = topK.filter((username) => labels.get(username) === "good").length;

  const denominator = Math.min(k, totalGood);
  const hitRate = denominator > 0 ? goodInTopK / denominator : 0;

  return { goodInTopK, totalGood, hitRate };
}

/** Build the effective label map for one query using the niche rule. */
export function labelsForQuery(labels: LabeledCreator[], query: EvalQuery): Map<string, Label> {
  return new Map(labels.map((creator) => [creator.username, creator.niche === query.goodNiche ? "good" : "bad"]));
}

/** Rank the fixture creators for a query and return only the usernames, best first. */
export async function rankUsernamesForQuery(query: EvalQuery, k?: number): Promise<string[]> {
  const ranked = await discover(new PooledFixtureProvider(), query.tags, { keywords: query.keywords, postCap: 1000 });
  const usernames = ranked.map((creator) => creator.profile.username);
  return k === undefined ? usernames : usernames.slice(0, k);
}

/** Run the whole fixture eval: every query, plus a pooled overall hit rate. */
export async function runFixtureEval(k: number = DEFAULT_K): Promise<EvalReport> {
  const queries = queriesJson as unknown as EvalQuery[];
  const labels = labelsJson as unknown as LabeledCreator[];

  const perQuery: QueryEval[] = [];
  for (const query of queries) {
    const rankedUsernames = await rankUsernamesForQuery(query);
    perQuery.push({ query, rankedUsernames, ...topKHitRate(rankedUsernames, labelsForQuery(labels, query), k) });
  }

  const goodInTopK = perQuery.reduce((sum, q) => sum + q.goodInTopK, 0);
  const totalGood = perQuery.reduce((sum, q) => sum + q.totalGood, 0);
  const denominator = perQuery.reduce((sum, q) => sum + Math.min(k, q.totalGood), 0);
  const hitRate = denominator > 0 ? goodInTopK / denominator : 0;

  return { queries: perQuery, overall: { goodInTopK, totalGood, hitRate } };
}
