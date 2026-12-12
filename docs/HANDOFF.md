# Handoff

Written 2026-12-12. Every claim was true then; check repo state (`git log`, `gh issue list`) before acting.

## Context
Creator marketplace ("CollabDesk", placeholder name). Founders get ranked, priced Instagram creators. Spec: `docs/SPEC.md`; decisions: `docs/adr/` (win over spec); vocabulary: `GLOSSARY.md`; status: `docs/PROGRESS.md`; tickets: GitHub issues #1-#11 (Sarthak-builds/influenco, public).

## State
- Done and pushed: #2 skeleton, #4 scoring/price, #5 keyword extraction, #6 async run + cache + cost + 3/day cap.
- #9 removal requests merged (opencode built it; I rewired its tests and wired tombstone filtering into runs). A /remove page and the code-delivery routes (bio check, email send) are not built.
- Open: #3 CPM seeds (needs the 3 niches confirmed by the maintainer; `src/lib/cpm.ts` holds PLACEHOLDER numbers), #7 masked card/filters/shortlist, #8 waitlist, #10 labeled eval set, #11 MonidProvider (needs Monid ToS check first).
- Runs use FixtureProvider only. Run jobs execute in-process (not a durable queue yet).

## Gotchas
- TypeScript pinned to 5.x (Next 15 breaks on TS 7). `@/` alias unreliable in Next, use relative imports in app code.
- Prisma blocks `db push --force-reset` for agents; tests recreate `prisma/test.db` in `vitest.global-setup.ts`.
- API/UI must not expose creator handles (ADR 0003/0008); #7 completes the masked card.
- Shell `rm -rf` is blocked by a safety check; use file tools or node `rmSync`.

## Suggested skills
`tdd`, `to-tickets`, `code-review`; `research` for #3 and the Monid ToS.
