import type { Band } from "./scoring";

// PLACEHOLDER values until issue #3 loads cited seed data. Not sourced; do not present as market data.
// USD cents per 1000 followers, per post.
const PLACEHOLDER: Record<Band, number> = { nano: 1500, micro: 1000, mid: 700, macro: 500 };
const COUNTRY_FACTOR: Record<string, number> = { US: 1, IN: 0.3 };

export function cpmCents(opts: { band: Band; countryCode?: string; niche?: string }): number {
  return Math.round(PLACEHOLDER[opts.band] * (COUNTRY_FACTOR[opts.countryCode ?? "US"] ?? 1));
}
