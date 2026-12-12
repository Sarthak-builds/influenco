import { describe, expect, it } from "vitest";
import { applyFilters, parseFilters } from "./filters";

const items = [
  { id: 1, band: "nano", audienceCountry: "US", priceHigh: 20_000 },
  { id: 2, band: "micro", audienceCountry: "IN", priceHigh: 80_000 },
  { id: 3, band: "micro", audienceCountry: "US", priceHigh: null },
];

describe("parseFilters", () => {
  it("parses budget in dollars to cents and ignores junk", () => {
    expect(parseFilters({ maxPrice: "250" }).maxPriceCents).toBe(25_000);
    expect(parseFilters({ maxPrice: "abc" }).maxPriceCents).toBeUndefined();
    expect(parseFilters({ band: "" }).band).toBeUndefined();
  });
});

describe("applyFilters", () => {
  it("combines filters with AND", () => {
    expect(applyFilters(items, { band: "micro", country: "US" }).map((i) => i.id)).toEqual([3]);
  });
  it("filters by max price and excludes unpriced items when a budget is set", () => {
    expect(applyFilters(items, { maxPriceCents: 50_000 }).map((i) => i.id)).toEqual([1]);
  });
  it("returns everything with no filters", () => {
    expect(applyFilters(items, {})).toHaveLength(3);
  });
});
