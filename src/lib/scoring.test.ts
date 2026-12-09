import { describe, expect, it } from "vitest";
import {
  authenticity, bandFor, budgetFit, engagementRate, estimatePrice, fit, nicheMatch, postsPerWeek,
} from "./scoring";
import type { RawPost, RawProfile } from "./providers/types";

const post = (likes: number, comments = 0, extra: Partial<RawPost> = {}): RawPost => ({
  igPostId: String(Math.random()), username: "u", caption: "", hashtags: [], likes, comments,
  mediaType: "image", postedAt: "2026-11-01T00:00:00Z", ...extra,
});

describe("bandFor", () => {
  it("uses the spec boundaries", () => {
    expect([9_999, 10_000, 99_999, 100_000, 499_999, 500_000].map(bandFor)).toEqual(
      ["nano", "micro", "micro", "mid", "mid", "macro"]);
  });
});

describe("engagementRate", () => {
  it("excludes the highest and lowest post", () => {
    const posts = [post(0), post(100), post(100), post(100), post(10_000)];
    expect(engagementRate(posts, 1000)).toBeCloseTo(0.1);
  });
  it("uses a plain mean below 3 posts and handles empty input", () => {
    expect(engagementRate([post(100), post(300)], 1000)).toBeCloseTo(0.2);
    expect(engagementRate([], 1000)).toBe(0);
    expect(engagementRate([post(5)], 0)).toBe(0);
  });
});

describe("postsPerWeek", () => {
  it("measures cadence over the posting span", () => {
    const posts = [0, 7, 14].map((d) => post(1, 0, { postedAt: new Date(Date.UTC(2026, 10, 1 + d)).toISOString() }));
    expect(postsPerWeek(posts)).toBeCloseTo(1);
  });
});

describe("nicheMatch", () => {
  it("is the share of keywords found", () => {
    const posts = [post(1, 0, { caption: "morning yoga", hashtags: ["fitness"] })];
    expect(nicheMatch(["yoga", "#fitness", "crypto", "cars"], posts)).toBeCloseTo(0.5);
    expect(nicheMatch([], posts)).toBe(0);
  });
});

describe("estimatePrice", () => {
  it("returns a range 0.7x to 1.3x of the point estimate, labelled Estimated", () => {
    const p = estimatePrice({ followers: 20_000, engagement: 0.03 });
    expect(p.label).toBe("Estimated");
    expect(p.high / p.low).toBeCloseTo(1.3 / 0.7, 1);
  });
  it("clamps the engagement multiplier to 0.6-1.6", () => {
    const lo = estimatePrice({ followers: 20_000, engagement: 0 });
    const hi = estimatePrice({ followers: 20_000, engagement: 1 });
    expect(hi.low / lo.low).toBeCloseTo(1.6 / 0.6, 1);
  });
  it("prices reels above posts and stories below", () => {
    const f = (format: "post" | "reel" | "story") => estimatePrice({ followers: 20_000, engagement: 0.03, format }).low;
    expect(f("reel")).toBeGreaterThan(f("post"));
    expect(f("story")).toBeLessThan(f("post"));
  });
  it("prices an India creator below a US creator", () => {
    const f = (c: string) => estimatePrice({ followers: 20_000, engagement: 0.03, countryCode: c }).low;
    expect(f("IN")).toBeLessThan(f("US"));
  });
});

describe("budgetFit", () => {
  const price = { low: 8000, high: 12000, label: "Estimated" as const }; // mid 10000
  it("is 1 at or below budget, 0 at 2x, linear between", () => {
    expect(budgetFit(price, 10_000)).toBe(1);
    expect(budgetFit(price, 20_000)).toBe(1);
    expect(budgetFit(price, 5_000)).toBe(0);
    expect(budgetFit(price, 6_667)).toBeCloseTo(0.5, 1);
    expect(budgetFit(price, 0)).toBe(0);
  });
});

describe("authenticity", () => {
  const profile: RawProfile = { username: "u", bio: "", followers: 5000, following: 500, posts: 100 };
  it("flags neutrally and never drops the score to zero", () => {
    const bad: RawProfile = { ...profile, following: 20_000 };
    const r = authenticity(bad, [post(10, 0)], 0.0001);
    expect(r.flags.length).toBe(3);
    expect(r.score).toBeGreaterThanOrEqual(0.1);
    expect(r.flags.join(" ").toLowerCase()).not.toContain("fake");
  });
  it("has no flags for healthy engagement", () => {
    expect(authenticity(profile, [post(200, 20)], 0.05).flags).toEqual([]);
  });
});

describe("fit", () => {
  const profile: RawProfile = { username: "u", bio: "", followers: 20_000, following: 800, posts: 200, countryCode: "US" };
  const mk = (caption: string, i: number) =>
    post(1200, 80, { caption, hashtags: ["yoga"], postedAt: new Date(Date.UTC(2026, 10, 30 - i * 3)).toISOString() });
  const posts = Array.from({ length: 12 }, (_, i) => mk("daily yoga flow", i));

  it("scores a matching creator higher than a non-matching one, within 0-100", () => {
    const a = fit({ profile, posts, keywords: ["yoga"], perCreatorBudgetCents: 100_000 });
    const b = fit({ profile, posts, keywords: ["crypto"], perCreatorBudgetCents: 100_000 });
    expect(a.score).toBeGreaterThan(b.score);
    expect(a.score).toBeLessThanOrEqual(100);
    expect(b.score).toBeGreaterThanOrEqual(0);
  });
  it("gives at most 3 reasons and keeps flagged creators scored", () => {
    const r = fit({ profile, posts, keywords: ["yoga"], perCreatorBudgetCents: 100_000 });
    expect(r.reasons.length).toBeLessThanOrEqual(3);
    expect(r.price.label).toBe("Estimated");
  });
});
