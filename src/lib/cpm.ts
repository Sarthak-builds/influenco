import type { Band } from "./scoring";

// Seed CPMs in USD cents per 1000 followers, per post. Derived from vendor blogs, see
// docs/research/cpm-seeds.md (ADR 0009, 0017). Directional only; no niche data exists.
// India converted at an assumed 1 USD = 85 INR.
const SEEDED: Record<string, Partial<Record<Band, number>>> = {
  US: { nano: 1680, micro: 3580 },
  IN: { nano: 910, micro: 560 },
};

// Mid and macro have no usable source yet. Placeholder, scaled down by size, not market data.
const UNSEEDED: Record<Band, number> = { nano: 1500, micro: 1000, mid: 700, macro: 500 };
const UNSEEDED_COUNTRY_FACTOR: Record<string, number> = { US: 1, IN: 0.3 };

export function isSeeded(band: Band, countryCode = "US"): boolean {
  return SEEDED[countryCode]?.[band] !== undefined;
}

export function cpmCents(opts: { band: Band; countryCode?: string; niche?: string }): number {
  const country = opts.countryCode ?? "US";
  const seeded = SEEDED[country]?.[opts.band];
  if (seeded !== undefined) return seeded;
  return Math.round(UNSEEDED[opts.band] * (UNSEEDED_COUNTRY_FACTOR[country] ?? 1));
}
