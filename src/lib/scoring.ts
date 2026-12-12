import type { RawPost, RawProfile } from "./providers/types";
import { cpmCents } from "./cpm";

export type Band = "nano" | "micro" | "mid" | "macro";
export type Format = "post" | "reel" | "story";

export const WEIGHTS = { niche: 0.4, engagement: 0.25, budget: 0.15, activity: 0.1, authenticity: 0.1 };

// Placeholder band averages until real data exists.
const BAND_ENGAGEMENT: Record<Band, number> = { nano: 0.05, micro: 0.03, mid: 0.02, macro: 0.015 };
const FORMAT_MULT: Record<Format, number> = { post: 1.0, reel: 1.4, story: 0.5 };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function bandFor(followers: number): Band {
  if (followers < 10_000) return "nano";
  if (followers < 100_000) return "micro";
  if (followers < 500_000) return "mid";
  return "macro";
}

/** Mean (likes+comments)/followers, excluding the highest and lowest post when there are 3+. */
export function engagementRate(posts: Pick<RawPost, "likes" | "comments">[], followers: number): number {
  if (!posts.length || followers <= 0) return 0;
  let vals = posts.map((p) => (p.likes + p.comments) / followers).sort((a, b) => a - b);
  if (vals.length >= 3) vals = vals.slice(1, -1);
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

export function postsPerWeek(posts: Pick<RawPost, "postedAt">[]): number {
  if (posts.length < 2) return 0;
  const t = posts.map((p) => Date.parse(p.postedAt));
  const days = (Math.max(...t) - Math.min(...t)) / 86_400_000;
  return days <= 0 ? 0 : (posts.length - 1) / (days / 7);
}

/** Share of the brand's keywords found in the creator's hashtags or captions (0-1). */
export function nicheMatch(keywords: string[], posts: Pick<RawPost, "caption" | "hashtags">[]): number {
  const kws = keywords.map((k) => k.replace(/^#/, "").toLowerCase()).filter(Boolean);
  if (!kws.length || !posts.length) return 0;
  const hay = posts.map((p) => `${p.caption} ${p.hashtags.join(" ")}`.toLowerCase()).join(" ");
  return kws.filter((k) => hay.includes(k)).length / kws.length;
}

export interface Price {
  low: number; // USD cents
  high: number;
  label: "Estimated";
}

export function estimatePrice(p: {
  followers: number;
  engagement: number;
  countryCode?: string;
  niche?: string;
  format?: Format;
  usageMultiplier?: number;
}): Price {
  const band = bandFor(p.followers);
  const engMult = clamp(p.engagement / BAND_ENGAGEMENT[band], 0.6, 1.6);
  const base = (p.followers / 1000) * cpmCents({ band, countryCode: p.countryCode, niche: p.niche });
  const adj = base * engMult * FORMAT_MULT[p.format ?? "post"] * (p.usageMultiplier ?? 1);
  return { low: Math.round(adj * 0.7), high: Math.round(adj * 1.3), label: "Estimated" };
}

/** 1.0 at or below per-creator budget, falling linearly to 0 at 2x (uses the range midpoint). */
export function budgetFit(price: Price, perCreatorBudgetCents: number): number {
  if (perCreatorBudgetCents <= 0) return 0;
  const mid = (price.low + price.high) / 2;
  if (mid <= perCreatorBudgetCents) return 1;
  return clamp(2 - mid / perCreatorBudgetCents, 0, 1);
}

export interface AuthenticityResult {
  score: number; // 0-1
  flags: string[]; // neutral wording, never "fake"
}

export function authenticity(profile: RawProfile, posts: RawPost[], engagement: number): AuthenticityResult {
  const flags: string[] = [];
  const band = bandFor(profile.followers);
  if (profile.following > 0 && profile.followers / profile.following < 0.5)
    flags.push("follows many more accounts than follow it");
  if (engagement < BAND_ENGAGEMENT[band] * 0.3) flags.push("engagement far below the band average");
  const likes = posts.reduce((a, p) => a + p.likes, 0);
  const comments = posts.reduce((a, p) => a + p.comments, 0);
  if (likes > 0 && comments / likes < 0.005) flags.push("very few comments relative to likes");
  return { score: clamp(1 - 0.3 * flags.length, 0.1, 1), flags };
}

export interface FitInput {
  profile: RawProfile;
  posts: RawPost[];
  keywords: string[];
  perCreatorBudgetCents: number;
}

export interface FitResult {
  score: number; // 0-100
  reasons: string[];
  price: Price;
  engagement: number;
  band: Band;
  flags: string[];
  postsPerWeek: number;
  engagementVsBand: number; // 1.0 = band average
}

export function fit(input: FitInput): FitResult {
  const { profile, posts } = input;
  const band = bandFor(profile.followers);
  const engagement = engagementRate(posts, profile.followers);
  const niche = nicheMatch(input.keywords, posts);
  const price = estimatePrice({ followers: profile.followers, engagement, countryCode: profile.countryCode });
  const budget = budgetFit(price, input.perCreatorBudgetCents);
  const perWeek = postsPerWeek(posts);
  const activity = clamp(perWeek / 3, 0, 1);
  const auth = authenticity(profile, posts, engagement);
  const engNorm = clamp(engagement / (2 * BAND_ENGAGEMENT[band]), 0, 1);

  const score =
    100 *
    (WEIGHTS.niche * niche +
      WEIGHTS.engagement * engNorm +
      WEIGHTS.budget * budget +
      WEIGHTS.activity * activity +
      WEIGHTS.authenticity * auth.score);

  const reasons: string[] = [];
  if (niche >= 0.5) reasons.push(`posts about ${Math.round(niche * 100)}% of your keywords`);
  const ratio = engagement / BAND_ENGAGEMENT[band];
  if (ratio >= 1.3) reasons.push(`engagement ${ratio.toFixed(1)}x the ${band} average`);
  if (perWeek >= 1.5) reasons.push(`posts about ${perWeek.toFixed(1)} times a week`);
  if (budget === 1) reasons.push("estimated price fits your budget");

  return {
    score: Math.round(score * 10) / 10,
    reasons: reasons.slice(0, 3),
    price,
    engagement,
    band,
    flags: auth.flags,
    postsPerWeek: perWeek,
    engagementVsBand: ratio,
  };
}
