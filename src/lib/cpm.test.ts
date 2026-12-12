import { describe, expect, it } from "vitest";
import { cpmCents, isSeeded } from "./cpm";

describe("cpmCents", () => {
  it("returns the sourced seed for US and IN nano and micro", () => {
    expect(cpmCents({ band: "nano", countryCode: "US" })).toBe(1680);
    expect(cpmCents({ band: "micro", countryCode: "IN" })).toBe(560);
  });
  it("defaults to US and ignores niche", () => {
    expect(cpmCents({ band: "nano" })).toBe(cpmCents({ band: "nano", countryCode: "US", niche: "fitness" }));
  });
  it("reports whether a band is seeded so callers can be honest", () => {
    expect(isSeeded("micro", "IN")).toBe(true);
    expect(isSeeded("mid", "US")).toBe(false);
    expect(isSeeded("nano", "GB")).toBe(false);
  });
  it("still prices unseeded cells instead of failing", () => {
    expect(cpmCents({ band: "mid", countryCode: "US" })).toBeGreaterThan(0);
    expect(cpmCents({ band: "nano", countryCode: "BR" })).toBeGreaterThan(0);
  });
});
