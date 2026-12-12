# CPM seed sources (issue #3)

Collected 2026-12-12 from web search result summaries. The pages themselves were not opened, so every figure should be confirmed against its source before anyone relies on it. All sources are vendor or agency blogs with inconsistent follower bands and no shared methodology. Treat the output as directional (ADR 0009, 0017).

## What the sources say (per post)

### US / global, USD
| Tier | Source | Range |
|---|---|---|
| Nano (~1k-10k) | [Influencer Marketing Hub](https://influencermarketinghub.com/instagram-influencer-rates/) | $10-$100 |
| Nano | [Hootsuite](https://blog.hootsuite.com/influencer-pricing/) | $20-$200 |
| Nano | [Influee](https://influee.co/gb/blog/instagram-influencer-pricing) | $25-$150 |
| Micro (~10k-100k) | [Later](https://later.com/blog/influencer-pricing-benchmarks-the-complete-2026-guide/) | $500-$2,500 |
| Micro | [Meltwater](https://meltwater.com/en/blog/influencer-marketing-costs-rates-pricing) | $50-$1,250 |
| Mid (~100k-500k) | [Influencer Marketing Hub](https://influencermarketinghub.com/instagram-influencer-rates/) | $500-$5,000+ (starting point, not a rate card) |

No usable per-post number was found for macro. Mid is a single source. Neither is seeded.

### India, INR
| Tier | Source | Range |
|---|---|---|
| Nano | [StarClinch](https://starclinch.com/blog/influencer-fees-in-india-complete-pricing-guide/) (as summarised) | Rs 2,000-8,000 |
| Nano | another guide in the same results | Rs 500-5,000 |
| Micro | multiple guides | Rs 5,000-25,000; Rs 6,000-35,000; practical baseline Rs 5,000-10,000 |

Reels run roughly 1.2-1.5x an image post (matches `format_multiplier` 1.4). Usage rights and exclusivity are extra.

## Derivation

Typical followers used per band: nano 5k, micro 30k. For each source take the range midpoint, divide by typical followers (in thousands), then average across sources. India is converted at an **assumed** 1 USD = 85 INR, which must be updated.

| Market | Band | Midpoints | Per 1k followers | Seed (USD cents / 1k) |
|---|---|---|---|---|
| US | nano | 55, 110, 87.5 | 11.0, 22.0, 17.5 -> 16.8 | 1680 |
| US | micro | 1500, 650 | 50.0, 21.7 -> 35.8 | 3580 |
| IN | nano | Rs 5,000, 2,750 | Rs 1,000, 550 -> 775 -> $9.1 | 910 |
| IN | micro | Rs 15,000, 20,500, 7,500 | Rs 500, 683, 250 -> 478 -> $5.6 | 560 |

## Known weaknesses
- **No niche data.** None of the sources gave niche-specific rates, so seeds are niche-agnostic. Do not add niche multipliers until real creator rates exist (ADR 0009 captures rates at claim).
- **Micro CPM above nano CPM** is an artefact of mixed band definitions and tiny samples, not a market truth. Price per follower normally falls with size.
- **Source spread is about 2x** within a band. The estimate's 0.7x-1.3x range does not cover it. Cards must keep saying "Estimated".
- **India figures** come from agency pages that may inflate to attract brands.
- **FX is an assumption.**

## Next
Replace these seeds with creator-stated rates collected at claim, then with completed deals (3+ per country, band).
