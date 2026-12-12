# Labeled eval set

> **These labels are SYNTHETIC.** They are derived mechanically from the
> `FixtureProvider` niches (`src/lib/providers/fixture.ts`): a creator is
> `good` for a query when its niche equals the query's `goodNiche`, and `bad`
> otherwise. This set only validates the eval harness itself. It says nothing
> about ranking quality on real creators, and it is not the launch gate from
> ADR 0010 — hand-labeled real creators are still required before launch.

## What this is

`labels.json` holds 30 creators (10 per niche), one record per fixture creator
`{ username, niche, label }`. Each label is the creator's label for the query
whose niche matches its own.

`queries.json` holds the three target product queries, one per niche:
`{ id, tags, keywords, goodNiche }`.

For any given query, the effective label of a creator is recomputed:

- `good` when `creator.niche === query.goodNiche`
- `bad` otherwise

So the same 30-creator set yields 10 good and 20 bad fits for each query.

## Running it

```sh
npm run eval
```

The command ranks the fixture creators for each query with `discover()` and
`FixtureProvider`, reports the top-20 hit rate per query and overall, and exits
non-zero when the overall hit rate falls below `0.7`.

Hit rate is `goodInTopK / min(k, totalGood)`: the share of a query's good
creators that land in the top 20. It is a recall measure, not precision.

## Replacing it with real labels

The harness (`src/lib/evalReport.ts`) is provider- and label-source agnostic.
Before launch, replace these fixture usernames and labels with hand-labeled
real creators and update `queries.json` to the real product descriptions.

## Why the harness ranks a pooled candidate set

`PooledFixtureProvider` ignores the hashtag filter so wrong-niche creators compete with good ones. Without it the
fixture search only returned the right niche and every run scored 1.00 regardless of the scoring code. Tests assert the
pool contains wrong-niche creators and that deliberately wrong keywords drop the hit rate.

A perfect 1.00 here still says little: fixture captions are generated from small per-niche word lists, so niche
matching is easy. Real labeled creators are required for a real number (ADR 0010).
