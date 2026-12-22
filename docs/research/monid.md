# Monid: can `MonidProvider` use it? (issue #11)

Checked 2026-12-22. Terms pages were read by a fetch agent and summarised; nobody has read them line by line.

## Verdict

Built (`src/lib/providers/monid.ts`), off unless `DISCOVERY_PROVIDER=monid`. Monid's own terms allow commercial use and building products on results. The per-provider terms are still unread.

## Access

- The claude.ai Monid connector offers only web search and page fetch. It has no Instagram endpoints, so it cannot feed the app.
- The app must call the HTTP API: `https://api.monid.ai`, `Authorization: Bearer monid_live_...`. Keys: https://app.monid.ai/access/api-keys.
- `POST /v1/discover`, `POST /v1/inspect` (both free), `POST /v1/run`, `GET /v1/runs/:runId`.
- `run` returns 200 with `output`, or 202 with a `runId` to poll. Check `providerResponse.httpStatus` too: a `COMPLETED` run can carry a 404 or 429.
- Prepaid balance; provider errors are not charged. No published Monid rate limits.

Docs: https://docs.monid.ai/api/overview.html, `/api/run.html`, `/api/runs.html`.

## Endpoints used (verified with live runs, 2026-12-22)

| `DiscoveryProvider` | Endpoint | Price | Observed |
|---|---|---|---|
| `searchByHashtag` | TikHub `/api/v1/instagram/v1/fetch_hashtag_posts` | $0.001 per call | 15 posts with owner usernames, cursor pagination, about 12 s |
| `getProfiles` | Apify `/apify/instagram-profile-scraper` | $0.00081 per profile | batch of usernames, about 10 s for 2 |
| `getPosts` | the profile result's `latestPosts` | included | 12 posts |

Not used: Apify `instagram-hashtag-scraper` ($0.00158 per post, about 16 times the TikHub price per post).

A cold run is capped at 6 hashtag pages and 60 profiles, about $0.055 at list price. `MONID_MAX_CENTS_PER_RUN` (default 25) is the hard cap.

## What the data lacks

- No country or language. Prices use US rates and the card says so; a country filter matches nobody.
- No public email. Live creators show as unreachable, and removal codes cannot be emailed (admin confirmation still works).
- Hashtag results include businesses and clubs, not only creators.

## Terms (last updated 2026-11-23)

https://monid.ai/legal/terms, https://monid.ai/legal/privacy

- 3.1, 7.1: may use results in own products and show them to end users.
- 3.3(a), 3.3(b): no reselling raw access; no product that substitutes for Monid or a provider.
- 7.2: store results **only as each Provider's terms allow**, and delete when required. We cache 7 days and keep creator rows.
- 7.3, 14: we are responsible for privacy and marketing law, and we indemnify Monid.
- 3.3(e): results may not decide eligibility for employment (also credit, insurance, housing). Worth asking a lawyer whether picking creators for paid work is touched.
- Instagram and Meta are not named. Monid's terms do not make scraping permitted by Instagram; ADR 0001's risk stands.

## Still open

1. Read the TikHub and Apify provider terms in the catalog listings (storage limits).
2. One full live search through the app.
