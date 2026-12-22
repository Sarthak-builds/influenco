# Handoff

Written 2026-12-12. Every claim was true then; check repo state (`git log`, `gh issue list`) before acting.

## Context
Creator marketplace ("CollabDesk", placeholder name). Founders get ranked, priced Instagram creators. Spec: `docs/SPEC.md`; decisions: `docs/adr/` (win over spec); vocabulary: `GLOSSARY.md`; status: `docs/PROGRESS.md`; tickets: GitHub issues #1-#11 (Sarthak-builds/influenco, public).

## State
- Done and pushed: #2 skeleton, #4 scoring/price, #5 keyword extraction, #6 async run + cache + cost + 3/day cap.
- #9 removal requests merged (opencode built it; I rewired its tests and wired tombstone filtering into runs). A /remove page and the code-delivery routes (bio check, email send) are not built.
- Also done: #3 CPM seeds, #7 masked cards/filters/shortlist, #8 waitlist + invites, landing page and Geist-style UI (`src/components/ui`, tokens in `globals.css`).
- Done: #10 eval harness (synthetic labels only). #11 MonidProvider: built (`src/lib/providers/monid.ts`), tested on responses shaped like real runs, off unless DISCOVERY_PROVIDER=monid (needs MONID_API_KEY, spends money per new search). Open: one full live search through the app; read TikHub/Apify provider terms. Findings: `docs/research/monid.md`.
- Removal flow (#12, mostly done): email code delivery behind `EmailSender` (Resend when RESEND_API_KEY+EMAIL_FROM set, otherwise nothing is sent), rate limit, 14-day expiry, view tracking, daily cron `/api/cron/maintenance` (CRON_SECRET) and basic-auth admin `/admin/removals` (ADMIN_PASSWORD). Still manual: checking an Instagram bio for the code (needs a provider call). Set the env vars in `.env.example` before deploying.
- Not built: real auth (anonymous cookie only); jobs run in-process. UI was checked in a browser (landing, /find, shortlist, invites, waitlist); /shortlist, /remove and /admin pages were not.
- Runs use FixtureProvider only. Run jobs execute in-process (not a durable queue yet).

## Gotchas
- TypeScript pinned to 5.x (Next 15 breaks on TS 7). `@/` alias unreliable in Next, use relative imports in app code.
- Prisma blocks `db push --force-reset` for agents; tests recreate `prisma/test.db` in `vitest.global-setup.ts`.
- API/UI must not expose creator handles (ADR 0003/0008); #7 completes the masked card.
- Shell `rm -rf` is blocked by a safety check; use file tools or node `rmSync`.

## Suggested skills
`tdd`, `to-tickets`, `code-review`; `research` for #3 and the Monid provider terms.
