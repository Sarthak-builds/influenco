import { getExtractor } from "../lib/keywords";
import { db } from "../lib/db";

export const dynamic = "force-dynamic";

const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString()}`;

type Params = { product?: string; run?: string };

export default async function Home({ searchParams }: { searchParams: Promise<Params> }) {
  const { product, run: runId } = await searchParams;

  const run = runId
    ? await db.searchRun.findUnique({ where: { id: runId }, include: { results: { orderBy: { fitScore: "desc" } } } })
    : null;

  let suggested: string[] = [];
  let error: string | null = null;
  if (product && !run) {
    try {
      const ex = await getExtractor().extract(product);
      suggested = [...new Set([...ex.hashtags, ...ex.keywords])];
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not extract keywords";
    }
  }
  const running = run && (run.status === "queued" || run.status === "running");

  return (
    <main>
      {running && <meta httpEquiv="refresh" content="2" />}
      <h1 className="text-2xl font-semibold">CollabDesk</h1>
      <p className="mt-1 text-sm text-gray-600">Fixture data. Prices are estimates, not quotes.</p>

      {!run && !suggested.length && (
        <form className="mt-4 space-y-2" action="/">
          <label className="block text-sm font-medium">Describe your product</label>
          <textarea name="product" defaultValue={product} rows={4} required
            placeholder="What it does and who it is for" className="w-full rounded border px-3 py-2" />
          <button className="rounded bg-black px-4 py-2 text-white">Find keywords</button>
          {error && <p className="text-sm text-red-700">{error}</p>}
        </form>
      )}

      {suggested.length > 0 && (
        <form className="mt-4 space-y-2" action="/api/searches" method="post">
          <label className="block text-sm font-medium">Confirm or edit these keywords</label>
          <textarea name="tags" defaultValue={suggested.join(", ")} rows={3}
            className="w-full rounded border px-3 py-2" />
          <button className="rounded bg-black px-4 py-2 text-white">Find creators</button>
        </form>
      )}

      {run && (
        <section className="mt-4">
          <p className="text-sm">
            {run.status === "failed" ? (
              <span className="text-red-700">Run failed: {run.error}</span>
            ) : running ? (
              <>Working: {run.stage} ({run.progress}%) · {run.results.length} creators so far</>
            ) : (
              <>{run.results.length} creators found</>
            )}{" "}
            · <a className="underline" href="/">start over</a>
          </p>
          <ul className="mt-2 space-y-2">
            {run.results.map((r, i) => {
              const d = JSON.parse(r.details) as { band: string; engagement: number; flags: string[]; followers: number };
              const reasons = JSON.parse(r.reasons) as string[];
              return (
                <li key={r.id} className="rounded border p-3 text-sm">
                  <div className="flex justify-between">
                    <b>Creator {i + 1}</b>
                    <span>Fit {r.fitScore} · Estimated {usd(r.priceLow ?? 0)}–{usd(r.priceHigh ?? 0)}</span>
                  </div>
                  <div className="text-gray-600">
                    {d.band} · {d.followers.toLocaleString()} followers · engagement {(d.engagement * 100).toFixed(1)}%
                  </div>
                  {reasons.length > 0 && <div className="mt-1">{reasons.join(" · ")}</div>}
                  {d.flags.length > 0 && <div className="mt-1 text-amber-700">Unusual pattern: {d.flags.join("; ")}</div>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
