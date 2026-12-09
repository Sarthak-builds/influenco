import { FixtureProvider } from "../lib/providers/fixture";
import { discover } from "../lib/discovery";
import { getExtractor } from "../lib/keywords";

const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString()}`;
const split = (s?: string) => (s ?? "").split(/[,\s]+/).map((t) => t.replace(/^#/, "").trim()).filter(Boolean);

type Params = { product?: string; tags?: string };

export default async function Home({ searchParams }: { searchParams: Promise<Params> }) {
  const { product, tags } = await searchParams;

  // Step 1: describe the product. Step 2: confirm or edit keywords. Step 3: results.
  let suggested: string[] = [];
  let error: string | null = null;
  if (product && !tags) {
    try {
      const ex = await getExtractor().extract(product);
      suggested = [...new Set([...ex.hashtags, ...ex.keywords])];
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not extract keywords";
    }
  }
  const tagList = split(tags);
  const results = tagList.length ? await discover(new FixtureProvider(), tagList) : [];

  return (
    <main>
      <h1 className="text-2xl font-semibold">CollabDesk</h1>
      <p className="mt-1 text-sm text-gray-600">Fixture data. Prices are estimates, not quotes.</p>

      {!tags && !suggested.length && (
        <form className="mt-4 space-y-2" action="/">
          <label className="block text-sm font-medium">Describe your product</label>
          <textarea name="product" defaultValue={product} rows={4} required
            placeholder="What it does and who it is for" className="w-full rounded border px-3 py-2" />
          <button className="rounded bg-black px-4 py-2 text-white">Find keywords</button>
          {error && <p className="text-sm text-red-700">{error}</p>}
        </form>
      )}

      {suggested.length > 0 && (
        <form className="mt-4 space-y-2" action="/">
          <label className="block text-sm font-medium">Confirm or edit these keywords</label>
          <textarea name="tags" defaultValue={suggested.join(", ")} rows={3}
            className="w-full rounded border px-3 py-2" />
          <button className="rounded bg-black px-4 py-2 text-white">Find creators</button>
        </form>
      )}

      {tagList.length > 0 && (
        <>
          <p className="mt-4 text-sm">
            {results.length} creators found for: {tagList.join(", ")} · <a className="underline" href="/">start over</a>
          </p>
          <ul className="mt-2 space-y-2">
            {results.map(({ profile, fit }) => (
              <li key={profile.username} className="rounded border p-3 text-sm">
                <div className="flex justify-between">
                  <b>{profile.username}</b>
                  <span>Fit {fit.score} · Estimated {usd(fit.price.low)}–{usd(fit.price.high)}</span>
                </div>
                <div className="text-gray-600">
                  {fit.band} · {profile.followers.toLocaleString()} followers · engagement {(fit.engagement * 100).toFixed(1)}%
                </div>
                {fit.reasons.length > 0 && <div className="mt-1">{fit.reasons.join(" · ")}</div>}
                {fit.flags.length > 0 && (
                  <div className="mt-1 text-amber-700">Unusual pattern: {fit.flags.join("; ")}</div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
