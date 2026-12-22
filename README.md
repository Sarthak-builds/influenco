# CollabDesk

Founders describe their product and get a ranked list of Instagram creators, with a fit score, the reasons behind it, and an estimated price for a paid post.

> **Status: working prototype on sample data.** Search, scoring, filters, shortlists and removal requests are built. Creators come from a built-in fixture, not from live Instagram data. Payments, escrow, creator accounts and messaging are planned, not built.

"CollabDesk" is a working name. The repository is called `influenco`.

## The problem

Founders do not know which creators fit their niche or what to pay them. Small creators get few paid offers and have no pricing reference. CollabDesk starts with the first half: find creators and explain the price.

## How it works

```mermaid
flowchart LR
  P[Product description] --> K[Keyword extraction]
  K --> R[Discovery run<br/>cached for 7 days]
  R --> S[Scoring]
  S --> C[Masked creator cards]
  C --> L[Shortlist or invite request]
  X[Removal request] --> T[Tombstone]
  T -.->|blocks| R
```

The fit score is a weighted sum, so every rank can be explained:

| Signal | Weight |
|---|---|
| Niche match with the product's keywords | 40% |
| Engagement compared with creators of the same size | 25% |
| Budget fit | 15% |
| Posting activity | 10% |
| Authenticity signals | 10% |

## Design choices

- **Prices are labelled "Estimated".** They come from follower count, engagement and rate tables. They are not quotes.
- **Unusual engagement is flagged, never hidden** ([ADR 0016](docs/adr/0016-authenticity-flags-never-hide.md)).
- **Creator identity is masked** on cards ([ADR 0008](docs/adr/0008-masked-card-contents.md)).
- **Creators can ask to be removed.** A hash tombstone keeps a removed profile from coming back ([ADR 0012](docs/adr/0012-removal-requests-and-tombstones.md)).

All 20 decisions are in [`docs/adr/`](docs/adr/).

## Run it

Needs Node.js and npm.

```bash
npm install
cp .env.example .env      # the defaults work for local use
npm run db:push           # creates the SQLite database
npm run dev               # http://localhost:3000
```

`ANTHROPIC_API_KEY` is optional. Without it, keyword extraction uses a simple local stub.

| Task | Command |
|---|---|
| Tests | `npm test` |
| Types | `npm run typecheck` |
| Ranking eval | `npm run eval` |

## Evaluation

`npm run eval` ranks 30 fixture creators for three products and fails if the top-20 hit rate is below 0.7. **The labels are synthetic**, so this checks that the harness works. It says nothing about ranking quality on real creators. Hand-labelled real creators are needed before launch ([details](eval/README.md)).

## Not done yet

- A live data provider (blocked on vendor access and terms)
- A real labelled evaluation set
- Creator sign-in, briefs, payments and escrow

## Stack

Next.js 15, React 19, TypeScript, Prisma with SQLite, Tailwind CSS, Vitest.

More: [product spec](docs/SPEC.md), [glossary](GLOSSARY.md), [progress](docs/PROGRESS.md).
