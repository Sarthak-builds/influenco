import { describe, expect, it } from "vitest";
import { FixtureProvider } from "./providers/fixture";
import { discover } from "./discovery";

describe("FixtureProvider", () => {
  const provider = new FixtureProvider();

  it("returns the same data on every instance (deterministic)", async () => {
    const a = await provider.getProfiles(["saas_creator_1"]);
    const b = await new FixtureProvider().getProfiles(["saas_creator_1"]);
    expect(a).toEqual(b);
  });

  it("returns 12 posts per creator", async () => {
    expect(await provider.getPosts("fitness_creator_3", 12)).toHaveLength(12);
  });
});

describe("discover on fixtures", () => {
  it("returns deduped creators for a niche's hashtags", async () => {
    const found = await discover(new FixtureProvider(), ["fitness", "yoga"]);
    const names = found.map((c) => c.profile.username);
    expect(found.length).toBeGreaterThan(5);
    expect(new Set(names).size).toBe(names.length);
    expect(names.every((n) => n.startsWith("fitness_"))).toBe(true);
  });

  it("ranks best fit first with scores in range and an Estimated price", async () => {
    const found = await discover(new FixtureProvider(), ["fitness", "yoga"], { keywords: ["yoga", "fitness"] });
    const scores = found.map((c) => c.fit.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores.every((s) => s >= 0 && s <= 100)).toBe(true);
    expect(found.every((c) => c.fit.price.label === "Estimated")).toBe(true);
  });

  it("returns nothing for unknown tags", async () => {
    expect(await discover(new FixtureProvider(), ["nonexistent"])).toEqual([]);
  });
});
