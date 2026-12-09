import { FixtureProvider } from "../lib/providers/fixture";
import { discover } from "../lib/discovery";

const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString()}`;

export default async function Home({ searchParams }: { searchParams: Promise<{ tags?: string }> }) {
  const { tags } = await searchParams;
  const tagList = (tags ?? "").split(/[,\s]+/).map((t) => t.trim()).filter(Boolean);
  const results = tagList.length ? await discover(new FixtureProvider(), tagList) : [];

  return (
    <main>
      <h1 className="text-2xl font-semibold">CollabDesk</h1>
      <p className="mt-1 text-sm text-gray-600">Fixture data. Prices are estimates, not quotes.</p>
      <form className="mt-4 flex gap-2" action="/">
        <input name="tags" defaultValue={tags} placeholder="hashtags, e.g. fitness, yoga"
          className="flex-1 rounded border px-3 py-2" />
        <button className="rounded bg-black px-4 py-2 text-white">Search</button>
      </form>
      {tagList.length > 0 && <p className="mt-4 text-sm">{results.length} creators found</p>}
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
            {fit.flags.length > 0 && <div className="mt-1 text-amber-700">Unusual pattern: {fit.flags.join("; ")}</div>}
          </li>
        ))}
      </ul>
    </main>
  );
}
