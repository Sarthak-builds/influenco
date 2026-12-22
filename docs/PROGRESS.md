# Progress

Last updated: 2026-12-09

## Status
Pre-code. Repo is empty apart from docs and installed skills. Spec v0.1 captured in `docs/SPEC.md`. Currently in **grilling** to settle open decisions before Phase 0.

## Done
- [x] Installed Matt Pocock skills (`.agents/skills`, symlinked into `.claude/skills`)
- [x] `docs/SPEC.md` (v0.1)
- [x] `docs/PROGRESS.md`, `docs/HANDOFF.md`

## In progress
- [x] Grill session on spec: rounds 1-5 done, ADRs 0001-0020, GLOSSARY.md started

## Next
- [x] Ran setup-matt-pocock-skills (GitHub tracker, CLAUDE.md, docs/agents/)
- [x] Spec published as issue #1; Phase 0-1 tickets are issues #2-#11 with native blocking edges
- [x] #2 walking skeleton built locally (uncommitted): Next 15, Prisma+SQLite, FixtureProvider, discover(), 4 tests, build passes
- [x] #4 scoring, #5 keyword extraction done and pushed
- [x] #6 async run, cache, cost, run cap done
- [x] #9 removal requests merged (delegated to opencode, reviewed, wired into runs)
- [x] #7 masked card, filters, shortlist; #8 waitlist and invite requests; landing page and Geist UI done
- [x] #3 CPM seeds (US/IN nano/micro, niche-agnostic, see docs/research/cpm-seeds.md)
- [x] #10 eval harness merged (synthetic labels; pooled candidates so it can fail). Real labeled set still needed before launch
- [ ] #11 MonidProvider: built and contract-tested, off unless DISCOVERY_PROVIDER=monid; one full live search through the app still to run (docs/research/monid.md)
- [ ] Commit and push, then close #2
- [ ] Phase 0 research: Stripe country support, backup payout partner, ASCI/ASAS/Media Council primary sources
- [ ] Monid ToS: Monid's own terms checked (commercial use allowed); TikHub and Apify provider terms unread

## Decisions log
Grill round 1 settled (see `docs/adr/0001`–`0006`): scraping is a bootstrap, brand-heavy fee and no subscription in MVP, masking defaults, same-region deals only with an India-US manual pilot, discovery tool first, one revision round. `GLOSSARY.md` started.
Round 2 (`0007`-`0010`): free tool with 3 runs/day, masked card contents, Estimated prices plus rate capture at claim, 3-minute cold runs, 30-creator labeled eval set gates launch.
Round 3 (`0011`-`0014`): minimal storage and 90-day purge, bio-code removal with hash tombstones, honest invite counts and OAuth-proof claims, Meta app review started in week 1, single US region.
Round 4 (`0015`-`0017`): embedding niche match, budget_fit definition, market term for Verified only, authenticity flags never hide, cited CPM seeds, creator rates flagged not blocked.
Round 5 (`0018`-`0020`): late-deal auto-refund, one change request, fee per pair, $50 minimum, manual disputes, organic-only usage default.
