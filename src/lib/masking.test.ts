import { describe, expect, it } from "vitest";
import { buildCardDetails, excerpt, sanitizeText, topTags } from "./masking";
import { fit } from "./scoring";
import type { RawPost, RawProfile } from "./providers/types";

const U = "jane_fit";

describe("sanitizeText", () => {
  it("removes emails, urls, handles, phones and the creator's own name", () => {
    const dirty = `DM @jane_fit or mail jane@fit.com, visit https://jane.fit/shop, www.jane.io, call +1 (415) 555-0100. jane_fit rocks`;
    const out = sanitizeText(dirty, U);
    for (const bad of ["@", "http", "www", ".io", "555", "jane_fit", ".com"]) expect(out.toLowerCase()).not.toContain(bad);
    expect(out).toContain("rocks");
  });
  it("is case-insensitive for the username", () => {
    expect(sanitizeText("Follow JANE_FIT now", U)).toBe("Follow now");
  });
});

describe("excerpt", () => {
  it("truncates long text with an ellipsis", () => {
    const e = excerpt("word ".repeat(100), U, 40);
    expect(e.length).toBeLessThanOrEqual(40);
    expect(e.endsWith("…")).toBe(true);
  });
});

describe("topTags", () => {
  it("ranks by frequency and drops tags containing the account name", () => {
    const posts = [{ hashtags: ["yoga", "janefit"] }, { hashtags: ["yoga", "flow"] }, { hashtags: ["jane_fit", "flow", "yoga"] }];
    expect(topTags(posts, U, 5)).toEqual(["yoga", "flow", "janefit"].filter((t) => t !== "janefit"));
  });
});

describe("buildCardDetails", () => {
  const profile: RawProfile = {
    username: U, bio: "mail me jane@fit.com", followers: 20_000, following: 500, posts: 100,
    countryCode: "IN", publicEmail: "jane@fit.com",
  };
  const posts: RawPost[] = Array.from({ length: 12 }, (_, i) => ({
    igPostId: `p${i}`, username: U, caption: `Morning flow ${i % 2} @brand_x https://x.co/${i} #yoga`, hashtags: ["yoga", "jane_fit"],
    likes: 800, comments: 40, mediaType: "image", postedAt: new Date(Date.UTC(2026, 10, 30 - i * 3)).toISOString(),
  }));

  it("never leaks identity into the serialized card", () => {
    const card = buildCardDetails(profile, posts, fit({ profile, posts, keywords: ["yoga"], perCreatorBudgetCents: 100_000 }));
    const json = JSON.stringify(card).toLowerCase();
    for (const bad of ["jane", "@", "http", "x.co", "brand_x"]) expect(json).not.toContain(bad);
    expect(card.reachable).toBe(true);
    expect(card.audienceCountry).toBe("IN");
    expect(card.excerpts.length).toBeGreaterThan(0);
  });
  it("does not expose the email itself, only reachability", () => {
    const card = buildCardDetails({ ...profile, publicEmail: undefined }, posts, fit({ profile, posts, keywords: [], perCreatorBudgetCents: 1 }));
    expect(card.reachable).toBe(false);
  });
});
