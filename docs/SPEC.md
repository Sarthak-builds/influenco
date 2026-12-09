# Creator Marketplace — Product & Technical Spec (v0.1)

Working name: **CollabDesk** (placeholder).
One line: founders describe their product and get a ranked, priced list of Instagram creators they can book for paid collabs. Creators claim a profile, set rates and get paid through escrow.

> Source of truth for the product. Decisions made during grilling are recorded in `docs/adr/` and vocabulary in `GLOSSARY.md`. Where they conflict with this file, ADRs win until this file is updated. Progress: `docs/PROGRESS.md`.

---

## 1. Problem and goals

**Founders** don't know which creators fit their niche, what to pay, or how to run a deal. Agencies charge 20–30% plus retainers, and DMs go unanswered.
**Creators**, especially micro (5k–100k), get few inbound paid offers and have no pricing reference.

**Goals (MVP):**
1. A founder gets a ranked list of 20–50 relevant creators with an estimated price in under 60 seconds.
2. A founder can brief, book, pay (escrow) and verify one collab end to end.
3. A creator can claim a profile, verify metrics through Instagram, set rates, and receive payout.

**Non-goals (MVP):** TikTok/YouTube, auto-DM outreach, long-term CRM, ad-whitelisting, contracts beyond a simple brief, a mobile app.

---

## 2. Users and key flows

### 2.1 Founder
1. Sign up, then describe the product (URL or text), target audience, budget and country.
2. System extracts niche keywords and hashtags (LLM) and the founder confirms or edits them.
3. Discovery runs and returns a ranked list (section 5).
4. Founder opens a creator card: metrics, recent posts, estimated or creator-set price, fit explanation.
5. Founder shortlists, then sends a **brief** (deliverable, dates, usage rights, disclosure requirement, budget).
6. Creator accepts, counters or declines. On accept, the founder pays into escrow.
7. Creator posts. Founder reviews the live post link and marks it approved, or escrow auto-releases after 72h if there is no dispute.

### 2.2 Creator
1. Receives an invite email or arrives directly. Claims a profile by logging in with Instagram (Graph API, Business/Creator account).
2. Metrics and audience demographics are pulled with their consent and marked **Verified**.
3. Sets rates per format (post, reel, story, bundle), availability, niches and categories they won't promote.
4. Receives requests, negotiates, delivers, gets paid through Stripe Connect.

### 2.3 Unclaimed creators
Scraped public profiles appear as **Unclaimed** with estimated pricing. Cards show niche, metrics, price and fit score, but the handle and profile link stay masked (see 10b.1). A founder can "Request invite". The system emails the creator only if a public business email exists on their profile. No DMs are automated, and no deal can close until the creator claims the profile.

---

## 3. Functional requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| F1 | Product-to-niche extraction (keywords, hashtags, audience) | P0 |
| F2 | Creator discovery by niche, follower band, country, language, budget | P0 |
| F3 | Creator profile card with metrics, recent posts, fit score, price | P0 |
| F4 | Price estimate with range and confidence label | P0 |
| F5 | Shortlists and notes | P0 |
| F6 | Brief creation and deal state machine | P0 |
| F7 | Creator claim via Instagram login, verified metrics | P0 |
| F8 | Creator rate card and availability | P0 |
| F9 | Escrow payments and payouts (Stripe Connect) | P0 |
| F10 | Post verification (link submit, Graph API check for claimed creators) | P1 |
| F11 | Messaging inside a deal | P1 |
| F12 | Reviews and ratings both ways | P1 |
| F13 | Disputes with admin resolution | P1 |
| F14 | Invite emails for unclaimed creators | P1 |
| F15 | Admin console: users, deals, disputes, removal requests | P0 |
| F16 | Saved searches and alerts for new matching creators | P2 |
| F17 | Masked creator identity (handle, links, contact) until a deal is funded; see section 10b | P0 |
| F18 | Contact-detail filter in messaging and briefs | P1 |
| F19 | Declining fee for repeat brand-creator pairs | P1 |
| F20 | Leakage metrics and pair-level repeat-booking tracking | P1 |
| F21 | Non-circumvention clause in Terms, accepted at sign-up | P0 |
| F22 | Discovery subscription tier (second revenue line) | P2 |
| F23 | Creator media-kit page and on-platform reputation (reviews, badges) | P1 |
| F24 | Per-country rules table (disclosure wording, permit checks, tax fields) applied to briefs and release gates; see section 10c | P0 |
| F25 | UAE Advertiser Permit number capture and check before escrow release for UAE-based deals | P1 (before UAE launch) |
| F26 | Multi-currency display, local-currency rate cards, USD view | P0 |
| F27 | Country-specific CPM tables for price estimation | P0 |
| F28 | Payout routing by creator country, with a backup payout partner where Stripe is unavailable | P0 |
| F29 | Audience-country filter and display (verified via Graph API) | P0 |

---

## 4. Data sources

### 4.1 Discovery (bootstrap): Monid
Use Monid's Instagram connectors (Apify actors exposed through Monid's `discover` / `inspect` / `run`):

| Need | Monid endpoint | Indicative cost |
|------|----------------|-----------------|
| Hashtag to posts to authors | `apify/instagram-hashtag-scraper` | per result |
| Find profiles by keyword | `apify/instagram-search-scraper` | per result |
| Profile metadata and recent media | `apify/instagram-profile-scraper` | ~$0.0016 / profile (+$0.004 with about section) |
| Post-level engagement | `apify/instagram-post-scraper` | ~$0.001 / post (+ detailed surcharge) |

Prices are from the open connector repo and must be re-checked against live `inspect` output before launch.
Runs are **asynchronous** (start, poll, results), so discovery is a background job with progress shown to the user.

### 4.2 Verified data (moat): Instagram Graph API
Via creator login (Instagram Login or Facebook Login for Business). Provides followers, reach, impressions, audience age/gender/country, and post insights. Verified data overrides scraped data and unlocks the **Verified** badge.

### 4.3 Provider abstraction
All external data goes through one interface so Monid, other vendors or fixtures can be swapped:

```ts
interface DiscoveryProvider {
  searchByHashtag(tags: string[], limit: number): Promise<RawPost[]>;
  searchByKeyword(q: string, limit: number): Promise<RawProfile[]>;
  getProfiles(usernames: string[]): Promise<RawProfile[]>;
  getPosts(username: string, n: number): Promise<RawPost[]>;
}
```
Implementations: `MonidProvider`, `FixtureProvider` (dev and CI, no network).

---

## 5. Discovery and ranking

### 5.1 Pipeline
1. **Extract:** LLM turns the product description into 10–20 hashtags and keywords, plus audience traits.
2. **Collect:** run hashtag and keyword searches, up to a cap (default 300 candidate posts).
3. **Dedupe:** group by author, so 300 posts yield about 80–150 unique creators.
4. **Hydrate:** fetch profiles for the top ~60 by occurrence (cost control), then last 12 posts for the top ~40.
5. **Score and rank**, then cache results per (niche, filters) for 7 days.

### 5.2 Metrics
- `engagement_rate = mean((likes + comments) / followers)` over the last 12 posts, excluding the highest and lowest.
- `posting_frequency` = posts per week.
- `niche_match` = embedding or keyword similarity between creator captions/hashtags and the product keywords (0–1).
- `authenticity_flags` = heuristics: follower/following ratio, comment-to-like ratio, engagement far below the follower-band norm, repeated generic comments.

### 5.3 Fit score (0–100)
```
fit = 0.40*niche_match + 0.25*norm(engagement_rate by band)
    + 0.15*budget_fit + 0.10*activity + 0.10*authenticity
```
Weights are configurable. Every card shows the top 2–3 reasons ("posts weekly about skincare", "engagement 2x band average"). See 10c.5 for the added market-match term.

### 5.4 Follower bands
Nano <10k, Micro 10–100k, Mid 100k–500k, Macro 500k+. MVP defaults to Nano and Micro, the most affordable and most open to offers.

---

## 6. Price estimation

```
base  = followers/1000 * cpm_by_niche_and_band
adj   = base * engagement_multiplier * format_multiplier * usage_rights_multiplier
range = [adj * 0.7, adj * 1.3]
```
- `cpm_by_niche_and_band`: seed table in the repo, tuned from real completed deals once available (per country, see 10c.4).
- `format_multiplier`: post 1.0, reel 1.4, story set 0.5, bundles discounted.
- `engagement_multiplier`: clamped 0.6–1.6.
- Shown as **a range** with a label: *Estimated* (scraped), *Creator-set* (rate card), or *Market-verified* (3+ completed deals).
- Creator-set rates always override the estimate.
- Disclaimer: estimates are guidance, not quotes.

---

## 7. Deal lifecycle

States: `DRAFT → SENT → NEGOTIATING → ACCEPTED → FUNDED → POSTED → APPROVED → RELEASED`
Side exits: `DECLINED`, `EXPIRED` (7 days no response), `CANCELLED`, `DISPUTED → RESOLVED`.

Rules:
- Funds are captured at `FUNDED` and held until `APPROVED`, or auto-release 72h after `POSTED` with no dispute.
- Platform fee: 12% on the first deal between a given brand and creator (10% charged to the brand, 2% to the creator), configurable. Repeat pairs get a declining fee (see 10b.3). Founder sees the total before paying.
- Creator identity is **masked until `FUNDED`** (see 10b.1). On `FUNDED`, the handle, profile link and in-deal messaging are revealed to the brand.
- Brief template requires the **paid-partnership label / #ad** disclosure, the deliverable, post date window, minimum time live (default 30 days), and usage rights.
- Cancellation before `POSTED` refunds the founder minus fees if the creator declines or no-shows. After `POSTED`, refunds go through dispute.

---

## 8. Architecture

```
Next.js (web, API routes)  ──  Postgres (Prisma)
        │
        ├── Job queue (BullMQ/Redis or pg-boss)
        │       ├── discovery.run   (Monid async runs, polling)
        │       ├── metrics.refresh (nightly for shortlisted creators)
        │       └── escrow.autorelease
        ├── Providers: MonidProvider | FixtureProvider
        ├── Instagram Graph API client
        ├── Stripe Connect (escrow, payouts)
        └── Email (invites, notifications)
```

**Stack:** Next.js + TypeScript, Postgres, Prisma, Tailwind, Stripe Connect, Resend or Postmark. SQLite is acceptable for local dev.

### 8.1 Core data model
- `User(id, role[founder|creator|admin], email, ...)`
- `Brand(id, user_id, name, url, description, keywords[])`
- `Creator(id, ig_username, ig_user_id?, claimed_by_user_id?, status[unclaimed|claimed|verified], niches[], country, language, bio, public_email?, removed_at?)`
- `CreatorMetricsSnapshot(id, creator_id, source[scraped|graph_api], followers, following, posts, engagement_rate, audience_json?, fetched_at)`
- `CreatorPost(id, creator_id, ig_post_id, caption, hashtags[], likes, comments, media_type, posted_at)`
- `RateCard(creator_id, format, price_cents, currency, min_lead_days)`
- `SearchRun(id, brand_id, params_json, status, cost_cents, created_at)`
- `SearchResult(search_run_id, creator_id, fit_score, reasons_json, price_low, price_high)`
- `Shortlist / ShortlistItem`
- `Deal(id, brand_id, creator_id, state, brief_json, price_cents, fee_cents, fee_rate, stripe_pi_id, post_url, posted_at, approved_at, identity_revealed_at)`
- `PairStats(brand_id, creator_id, deals_completed, first_deal_at, last_deal_at, last_interaction_at)` — drives the declining fee and leakage detection
- `LeakageSignal(id, brand_id, creator_id, type[contact_filter_hit|view_then_drop|repeat_gap], detected_at)`
- `Subscription(user_id, tier[free|pro], credits_remaining, renews_at)`
- `CountryRule(country_code, disclosure_text, disclosure_required, permit_required, permit_type, tax_fields_json, payout_provider, status[verified|unverified|blocked], verified_at, source_url)`
- `CpmRate(country_code, niche, band, format, cpm_cents, currency, source[seed|deals], updated_at)`
- `CreatorPermit(creator_id, country_code, permit_type, permit_number, valid_until, verified_at)`
- `Creator` also gains `country_code`, `audience_countries_json` (verified source preferred), `payout_provider`, `currency`
- `Deal` also gains `currency`, `fx_rate_locked`, `brand_country`, `creator_country`
- `TermsAcceptance(user_id, terms_version, accepted_at)`
- `Message(deal_id, sender_id, body)`
- `Review(deal_id, reviewer_id, rating, text)`
- `Dispute(deal_id, opened_by, reason, resolution)`
- `RemovalRequest(creator_id, requester_contact, status)`

### 8.2 API surface (REST)
```
POST /api/brands                      create brand + extract keywords
POST /api/searches                    start discovery run   -> 202 {id}
GET  /api/searches/:id                status + results (paginated)
GET  /api/creators/:id                profile card
POST /api/shortlists/:id/items
POST /api/deals                       create brief
POST /api/deals/:id/{send|accept|counter|fund|post|approve|dispute}
POST /api/creators/claim/start        begin Instagram login
GET  /api/creators/claim/callback
PUT  /api/creators/me/rates
POST /api/removal-requests
```

---

## 9. Cost model
- A discovery run (~60 profiles plus ~40 creators × 12 posts) is roughly **$0.10 + $0.50, under $1**, at published rates. Fewer if cached.
- Mitigations: cache per niche for 7 days, cap candidates, hydrate only top-ranked, set a per-user daily budget.
- LLM keyword extraction: negligible (one short call per brand).
- Record `cost_cents` per `SearchRun` so margins are visible from day one.

---

## 10. Legal, privacy and platform risk

| Risk | Mitigation |
|------|-----------|
| Instagram/Meta terms prohibit scraping | Scrape public data only, via a vendor, as bootstrap. Make Graph API verified data the primary source. Keep the provider abstraction so the source can be swapped or switched off quickly. Get legal review before launch. |
| Privacy (GDPR, CCPA, India DPDP) | Store public fields only, plus a business email if public on the profile. Public **removal request** form, 7-day SLA. Delete on request and block re-ingestion. Privacy policy with lawful basis. |
| Undisclosed ads (FTC, ASCI, ASA) | Brief template mandates the disclosure label. Check the post for it where Graph API allows. |
| Payments and KYC | Stripe Connect handles KYC and payouts. Never hold funds outside Stripe. Check Connect country support. |
| Fake-engagement claims | Show "unusual pattern" flags, never "fake". |
| Inaccurate estimates | Label as estimates, and let creators correct their profile. |
| Invite emails | Public business emails only, unsubscribe link, honor opt-outs. |
| Country-specific rules (UAE permit, disclosure, tax) | Per-country rules table (10c.2) with `verified` status; deals only between verified markets. Lawyer review per market before enabling. Rules re-reviewed on a schedule. |
| Cross-border payout limits | Payout routing with a backup provider (10c.3); check Stripe country support before committing; show payout fees to creators upfront. |
| Platform leakage (brands and creators transacting off-platform) | See section 10b: masked identity until funded, contact filtering, declining repeat fee, escrow and compliance value, subscription revenue, non-circumvention clause (lawyer review required). |

---

## 10b. Anti-leakage design (platform disintermediation)

Risk: a brand finds a creator here, then contacts and pays them directly to skip the fee. This cannot be fully prevented, because Instagram is public. The goal is to add friction and, more importantly, make staying on the platform worth more than leaving. Leakage is highest on repeat deals once trust exists.

### 10b.1 Masked identity until funded
- Before `FUNDED`, creator cards show niche, follower band, engagement, estimated or set price, fit score, and reasons. They do **not** show the Instagram handle, profile URL, bio links, public email or avatar-linked post thumbnails.
- Post previews are shown as metrics and caption excerpts only, with no media or links that identify the account.
- After `FUNDED`, the handle and profile link are revealed to the brand, and in-deal messaging opens.
- Known limit: anyone can reverse-search a creator from public content. Masking is friction, not protection, and the spec must not claim otherwise. Verified (claimed) creators may opt in to being public.
- Tension with unclaimed profiles: masked cards still need to be useful, so the card must carry enough signal (metrics, topics, audience country) to decide without the handle.

### 10b.2 Contact-detail filtering
- Messages and briefs are scanned for emails, phone numbers, URLs, "@handles" and phrases like "DM me" or "WhatsApp". Hits are blocked or redacted before funding, and logged as `LeakageSignal(contact_filter_hit)`.
- After `FUNDED`, filtering is relaxed for the deal's own handle, since it has been revealed.

### 10b.3 Fee design
- Fee on the first deal for a brand-creator pair: 12% (default).
- Declining schedule for the same pair: deal 2 → 9%, deal 3 → 7%, deal 4+ → 5% (configurable, tuned from data). This removes most of the incentive to go direct on repeat deals.
- Hard floor per deal (for example $5) so very small deals still cover payment costs.
- Fee is shown to both sides before funding.

### 10b.4 Reasons to stay on the platform
- **Escrow and protection:** funds held until post verification, with dispute handling.
- **Post verification:** proof the post went live and stayed up for the minimum duration.
- **Compliance:** per-country disclosure wording, permit checks, invoices and tax forms handled by the platform.
- **Creator:** verified-metrics badge, on-platform reviews and reputation, media-kit page, inbound offers.
- **Brand:** campaign reporting, one-click rebooking, deal history, and saved shortlists.

### 10b.5 Revenue not tied to a single transaction
- Discovery subscription (search credits, match reports, saved searches and alerts) so a leaked deal does not remove all revenue from that brand.
- Optional paid add-ons: verified-audience reports and campaign performance reports.

### 10b.6 Contract terms
- Terms of Service include a non-circumvention clause: if a brand books a creator introduced through the platform and pays outside it within 12 months of the introduction, a fee equal to the platform fee on that payment is owed. Accepted at sign-up and logged in `TermsAcceptance`.
- Needs lawyer review per launch market. Hard to detect and costly to enforce on small or cross-border deals, so it is a deterrent and not a reliance. Do not use deceptive methods, hidden tracking, or surveillance of off-platform communications to enforce it.

### 10b.7 Detection (signals, not punishment)
- `view_then_drop`: a brand opens a creator card or sends a brief and no deal follows, then the same pair's creator later shows stronger activity.
- `repeat_gap`: a pair that completed deals stops booking while both stay active.
- `contact_filter_hit` counts per brand.
- Use these to tune fees, onboarding and product value. Warnings may be shown, but accounts are not banned on signals alone.

### 10b.8 Open decisions
- Whether to mask handles for **claimed** creators by default or let them choose.
- Whether the declining fee applies per pair or per brand.
- Whether to charge a flat unlock fee to reveal contact before funding, as an alternative to full masking.

---

## 10c. Multi-market design (US, India, UAE, Singapore, UK and others)

Global from day one in the data model, but markets are enabled one at a time. Each market has a status (`verified`, `unverified`, `blocked`) in `CountryRule`; deals are only allowed when both countries' rules are `verified`.

### 10c.1 Market roles and launch order

| Market | Role | Notes |
|---|---|---|
| US / SF | Demand (app founders with budget) | Founder outreach, demos, community events. FTC disclosure rules apply. |
| India | Supply (creators) and some local demand | Large creator base, lower rates. Payout restrictions must be solved first (10c.3). |
| UAE / Dubai | Both, after launch | Advertiser Permit check required (10c.2). Later phase. |
| Singapore | Demand and regional hub | Local advertising rules not yet verified; research before enabling. |
| UK | Optional | ASA / CMA disclosure rules; same model as US with different wording. |

Order: Phase 1 India supply + US demand (hand-managed cross-border deals to test price gaps and payouts) → Phase 2 Singapore and UK if rules and payouts are simple → Phase 3 UAE once the permit check is built and reviewed by a lawyer.

### 10c.2 Per-country rules table
A `CountryRule` row is the single source for what a deal in that country must do. It drives the brief template, release gates and invoice fields.

- **Disclosure:** required label and placement, inserted into the brief automatically. US: clear disclosure of the material connection, platform paid-partnership tool used in addition to a clear label, vague tags (e.g. #ambassador) not enough. UK: clear label such as "ad" or "paid partnership". India and Singapore: **unverified**, research ASCI and ASAS guidelines before enabling.
- **UAE Advertiser Permit:** secondary sources report the UAE Media Council permit is mandatory for promotional content, paid or unpaid, and that brands are expected to verify it before paying a creator. For UAE-based creators the platform captures permit number, validity and type, shows it on the card, and blocks escrow release without a valid permit. Visitors need a different permit through approved agencies. Sources conflict on enforcement dates and fines (reported up to Dh1 million), and none were the Media Council's own text. **Verify with the Media Council and a UAE lawyer before launch.**
- **Tax and invoice fields:** per country (tax ID, VAT/GST/GSTIN, invoice format), collected at onboarding. Details unverified; research per market.
- Every rule row stores `source_url` and `verified_at`, re-reviewed on a schedule (e.g. every 6 months).

### 10c.3 Payments and payouts
- Stripe Connect is the default for brand charges and escrow. Cross-border payouts are reported to carry a 0.25% fee and are limited to supported countries; India has restrictions. **Official country list for UAE and Singapore not confirmed**; check Stripe's cross-border payout and Connect country pages before committing.
- `payout_provider` is set per creator country: `stripe` or a fallback partner (e.g. Wise, Payoneer, local provider), evaluated in Phase 0.
- Escrow rules in section 7 apply unchanged, but the payout step routes through the provider. Provider fees shown to the creator before they accept.
- FX: brand pays in its currency, creator is paid in theirs, rate locked at funding (`fx_rate_locked`). Both sides see the converted amount.

### 10c.4 Pricing and currency
- Price estimates use `CpmRate` by country, niche, band and format, not one global table.
- Creator rate cards are set in the creator's local currency. Brands see local currency with a USD equivalent, and can filter by budget in USD.
- Seed tables from public sources, labeled estimates until at least 3 completed deals exist per (country, niche, band).

### 10c.5 Audience location
- Audience country (Graph API insights when verified, otherwise estimated) is a top-level filter and card field. A creator in India with a US audience can serve a US app; one with an India-only audience cannot.
- `fit` gains a market-match term: share of audience in the brand's target countries. Suggested weight 0.15, taken proportionally from the other terms and tuned from data.

### 10c.6 Language and time zones
- Language is a creator attribute and filter. UI localization out of scope for MVP, but briefs and messages carry a language tag.
- Deadlines stored in UTC, displayed in each user's time zone.

### 10c.7 Go-to-market by market
- US/SF: founder communities (Reddit, Indie Hackers, Product Hunt), meetups, free creator match report as lead magnet.
- India: creator recruitment through DMs and email, media kit as free value, "get paid by founders abroad" pitch.
- UAE: warm intros and agency partnerships, permit-verified badge as a selling point.
- Singapore: startup communities and accelerators, positioned as a regional hub.

### 10c.8 Open decisions
- Which payout partners outside Stripe-supported countries, and their fees.
- Whether to allow cross-border deals at launch or start with same-region pairs.
- Whether to enforce permit checks for all UAE-targeting posts (including non-UAE creators) or only UAE-based creators.
- Who handles tax reporting (platform vs. user) per market.

### 10c.9 Research findings (Dec 2026; secondary sources, none legal advice)
All rows stay `unverified` in `CountryRule` until checked against the primary source and a local lawyer.

| Country | Finding | Primary source to check |
|---|---|---|
| India | ASCI: disclosure required for any "material connection" (payment, free products, gifts, trips, barter). Accepted labels include Ad, Advertisement, Sponsored, Collaboration, Partnership. Platform paid-partnership tool alone not enough. Label upfront, not buried in hashtags. Video label duration rules apply; live streams need announcement plus text. Brand and influencer share responsibility. Health and finance claims need qualifications disclosed. Sources disagree on #collab and on a "verbal disclosure in first 10 seconds" claim. | ascionline.in guidelines PDF |
| Singapore | ASAS: sponsored posts need a clear, prominent label (e.g. #ad, #sponsored) visible without expanding the caption. Free products and gifts count. Overseas influencers targeting Singapore consumers are covered. Brand responsibility not solely the influencer's. Sources name different ASAS documents. | asas.org.sg |
| UAE | Media Council Advertiser Permit reported mandatory from 1 Feb 2026 for paid and unpaid promotion, no follower threshold. Brands reported expected to verify permits. Residents need an electronic media trade licence; visitors need a Visiting Advertiser Permit via an accredited agency. Fee reports conflict (free for 3 years, then AED 1,000 or 1,500). Fine reports conflict (AED 5,000–40,000 without a permit, up to AED 1M for content breaches). Financial influencers may face a separate framework. | uaemc.gov.ae |
| US | FTC: disclose material connections; platform tool alone not enough; vague tags insufficient. | ftc.gov endorsement guides |
| UK | ASA / CMA: clear labels such as "ad". | asa.org.uk |
| Stripe payouts | Stripe docs list self-serve cross-border payouts between US, Canada, UK, EEA and Switzerland only. UAE and Singapore appear in the "separate charges and transfers" region list, which is not confirmation of cross-border payout destinations. Global Payouts adds countries over time; UAE, Singapore and India not found in changelogs reviewed. India has restricted fund flows. | Stripe Global Payouts country list; Stripe sales |

Implication: India and UAE creators likely need either a local Stripe connected account or a backup payout partner. Plan the partner evaluation in Phase 0.

---

## 11. Success metrics
- Sign-up to first shortlist under 5 minutes.
- Search-to-shortlist above 40%, shortlist-to-brief above 15%.
- Invited-creator claim rate above 10%.
- Deal completion above 70%, dispute rate below 5%.
- Positive gross margin per search (cost under $1).
- Median price-estimate error vs. final deal price under 35% after 50 deals.
- Repeat-booking rate for pairs after deal 1 at or above 40%, with a drop tracked as a leakage warning.
- Share of briefs that trip the contact filter below 5%.
- Share of revenue from non-transaction sources above 20% by month 12.

---

## 12. Roadmap
- **Phase 0 (week 1):** repo, schema, `FixtureProvider`, search UI on fixtures, fit and price formulas with unit tests. In parallel: verify Stripe country support, pick a backup payout partner, research ASCI, ASAS and Media Council rules for `CountryRule` seeds.
- **Phase 1 (weeks 2–3):** `MonidProvider`, async discovery jobs, creator cards, shortlists, caching, cost tracking.
- **Phase 2 (weeks 4–5):** creator claim via Instagram login, verified metrics, rate cards, invite emails, removal-request flow.
- **Phase 3 (weeks 6–7):** deals, briefs, messaging, Stripe Connect escrow, post verification, admin console.
- **Phase 4 (week 8+):** reviews, disputes, saved searches, CPM tuning from real deals; evaluate TikTok and YouTube via Monid's free endpoints.

---

## 13. Open questions
1. Launch markets: global by design, enabled one at a time. Phase 1 is India supply + US demand; next markets depend on payout and rules verification (10c).
2. Monetization: take rate only, or also a discovery subscription?
3. Who pays the fee: brand, creator, or split?
4. Scraping at launch, or Graph-API-only plus creator sign-up (slower cold start)?
5. Does Monid's Terms allow this kind of commercial use of its data? Check before building on it.
6. Do brands get content approval before posting, and how many revision rounds?
7. Leakage: mask handles for claimed creators by default or by choice? Declining fee per pair or per brand? Flat contact-unlock fee instead of full masking? (10b.8)

---

## 14. Testing
- Unit: fit score, price estimate, engagement calculation, deal state machine.
- Contract: `DiscoveryProvider` tests run against `FixtureProvider` and replayed Monid fixtures (recorded responses, no network in CI).
- Integration: Stripe test mode for escrow, Instagram Graph API with test users.
- E2E: search → shortlist → brief → fund → post → release, on fixtures and test-mode payments.
