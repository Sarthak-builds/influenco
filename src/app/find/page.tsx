import Link from "next/link";
import { db } from "../../lib/db";
import { getAccountId } from "../../lib/account";
import { getExtractor } from "../../lib/keywords";
import { applyFilters, parseFilters } from "../../lib/filters";
import { invitedIds, inviteStats, shortlistedIds } from "../../lib/engagement";
import { markViewed } from "../../lib/removalOps";
import { Button, Container, Input, Select, Textarea, Badge } from "../../components/ui";
import { CreatorCard, type CardResult } from "../../components/creator-card";
import type { CardDetails } from "../../lib/masking";

export const dynamic = "force-dynamic";

type Params = { product?: string; run?: string; band?: string; country?: string; maxPrice?: string };

export default async function Find({ searchParams }: { searchParams: Promise<Params> }) {
  const q = await searchParams;
  const accountId = await getAccountId();

  const run = q.run
    ? await db.searchRun.findUnique({ where: { id: q.run }, include: { results: { orderBy: { fitScore: "desc" } } } })
    : null;

  let suggested: string[] = [];
  let error: string | null = null;
  if (q.product && !run) {
    try {
      const ex = await getExtractor().extract(q.product);
      suggested = [...new Set([...ex.hashtags, ...ex.keywords])];
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not extract keywords";
    }
  }

  const running = run && (run.status === "queued" || run.status === "running");
  const all: CardResult[] = (run?.results ?? []).map((r) => ({
    creatorId: r.creatorId,
    fitScore: r.fitScore,
    reasons: JSON.parse(r.reasons) as string[],
    priceLow: r.priceLow,
    priceHigh: r.priceHigh,
    details: JSON.parse(r.details) as CardDetails,
  }));
  const filters = parseFilters(q);
  const shown = applyFilters(
    all.map((r) => ({ ...r, band: r.details.band, audienceCountry: r.details.audienceCountry, priceHigh: r.priceHigh })),
    filters,
  );
  await markViewed(db, shown.map((r) => r.creatorId));
  const countries = [...new Set(all.map((r) => r.details.audienceCountry).filter(Boolean))] as string[];
  const [shortlisted, invited, stats] = accountId
    ? await Promise.all([shortlistedIds(db, accountId), invitedIds(db, accountId), inviteStats(db, accountId)])
    : [new Set<string>(), new Set<string>(), { requests: 0, reachable: 0 }];
  const back = `/find?${new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString()}`;

  return (
    <Container className="pt-10">
      {running && <meta httpEquiv="refresh" content="2" />}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tighter">Find creators</h1>
          <p className="mt-1 text-sm text-muted">Fixture data for now. Prices are estimates, not quotes.</p>
        </div>
        <div className="flex items-center gap-3 text-sm text-muted">
          {stats.requests > 0 && <span>{stats.requests} invite requests, {stats.reachable} reachable</span>}
          <Link href="/shortlist" className="underline underline-offset-4 hover:text-fg">Shortlist ({shortlisted.size})</Link>
        </div>
      </div>

      {!run && !suggested.length && (
        <form className="mt-8 max-w-2xl space-y-3" action="/find">
          <label className="block text-sm font-medium" htmlFor="product">Describe your product</label>
          <Textarea id="product" name="product" defaultValue={q.product} rows={4} required
            placeholder="What it does and who it is for. For example: a yoga app for busy parents with 10 minute routines." />
          <Button>Find keywords</Button>
          {error && <p className="text-sm text-danger">{error}</p>}
        </form>
      )}

      {suggested.length > 0 && (
        <form className="mt-8 max-w-2xl space-y-3" action="/api/searches" method="post">
          <label className="block text-sm font-medium" htmlFor="tags">Confirm or edit these keywords</label>
          <Textarea id="tags" name="tags" defaultValue={suggested.join(", ")} rows={3} className="font-mono" />
          <Button>Find creators</Button>
        </form>
      )}

      {run && (
        <section className="mt-8">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {run.status === "failed" ? (
              <Badge tone="warn">Run failed: {run.error}</Badge>
            ) : running ? (
              <>
                <Badge tone="accent">{run.stage}</Badge>
                <div className="h-1.5 w-40 overflow-hidden rounded-full bg-subtle">
                  <div className="h-full bg-fg transition-all" style={{ width: `${run.progress}%` }} />
                </div>
                <span className="text-muted">{run.results.length} creators so far</span>
              </>
            ) : (
              <span className="text-muted">{shown.length} of {all.length} creators</span>
            )}
            <Link href="/find" className="ml-auto text-muted underline underline-offset-4 hover:text-fg">New search</Link>
          </div>

          <form className="mt-4 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-subtle p-4" action="/find">
            <input type="hidden" name="run" value={run.id} />
            <label className="text-xs text-muted">Band
              <Select name="band" defaultValue={q.band ?? ""} className="mt-1 w-32">
                <option value="">Any</option>
                {["nano", "micro", "mid", "macro"].map((b) => <option key={b} value={b}>{b}</option>)}
              </Select>
            </label>
            <label className="text-xs text-muted">Audience country
              <Select name="country" defaultValue={q.country ?? ""} className="mt-1 w-32">
                <option value="">Any</option>
                {countries.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </label>
            <label className="text-xs text-muted">Max price (USD)
              <Input name="maxPrice" type="number" min="0" defaultValue={q.maxPrice ?? ""} placeholder="e.g. 500" className="mt-1 w-32" />
            </label>
            <Button variant="secondary" size="sm" className="h-10">Apply</Button>
          </form>

          <div className="mt-6 space-y-4">
            {shown.map((r, i) => (
              <CreatorCard key={r.creatorId} rank={i + 1} r={r}
                shortlisted={shortlisted.has(r.creatorId)} invited={invited.has(r.creatorId)} back={back} />
            ))}
            {!running && shown.length === 0 && all.length > 0 && (
              <p className="py-12 text-center text-sm text-muted">No creators match these filters.</p>
            )}
          </div>
        </section>
      )}
    </Container>
  );
}
