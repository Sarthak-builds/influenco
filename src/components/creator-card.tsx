import { Badge, Button, Card } from "./ui";
import { inviteAction, shortlistAction } from "../app/actions";
import type { CardDetails } from "../lib/masking";

const usd = (cents: number) => `$${Math.round(cents / 100).toLocaleString()}`;
const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n));

export interface CardResult {
  creatorId: string;
  fitScore: number | null;
  reasons: string[];
  priceLow: number | null;
  priceHigh: number | null;
  details: CardDetails;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="font-mono text-sm">{value}</div>
    </div>
  );
}

/** Masked card: no handle, link, email or media (ADR 0003, 0008). */
export function CreatorCard({
  rank, r, shortlisted, invited, back,
}: { rank: number; r: CardResult; shortlisted: boolean; invited: boolean; back: string }) {
  const d = r.details;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted">#{rank}</span>
            <Badge>{d.band}</Badge>
            <Badge>{d.audienceCountry ? `${d.audienceCountry} audience (est.)` : "Country unknown: US rates"}</Badge>
            {d.flags.length > 0 && <Badge tone="warn">Unusual pattern</Badge>}
          </div>
          {r.reasons.length > 0 && <p className="mt-2 text-sm">{r.reasons.join(" · ")}</p>}
        </div>
        <div className="text-right">
          <div className="text-xs text-muted">Fit</div>
          <div className="text-2xl font-semibold tracking-tight">{Math.round(r.fitScore ?? 0)}</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
        <Stat label="Followers" value={compact(d.followers)} />
        <Stat label="Engagement" value={`${(d.engagement * 100).toFixed(1)}% (${d.engagementVsBand.toFixed(1)}x band)`} />
        <Stat label="Posts / week" value={d.postsPerWeek.toFixed(1)} />
        <Stat label="Estimated price" value={`${usd(r.priceLow ?? 0)}–${usd(r.priceHigh ?? 0)}`} />
      </div>

      {d.tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {d.tags.map((t) => (
            <span key={t} className="rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-xs text-muted">#{t}</span>
          ))}
        </div>
      )}

      {d.excerpts.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-muted">
          {d.excerpts.map((e) => (
            <li key={e} className="border-l-2 border-line pl-3">{e}</li>
          ))}
        </ul>
      )}

      {d.flags.length > 0 && <p className="mt-3 text-xs text-warn">{d.flags.join("; ")}</p>}

      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <form action={shortlistAction}>
          <input type="hidden" name="creatorId" value={r.creatorId} />
          <input type="hidden" name="back" value={back} />
          <Button variant={shortlisted ? "primary" : "secondary"} size="sm">
            {shortlisted ? "Shortlisted" : "Shortlist"}
          </Button>
        </form>
        <form action={inviteAction}>
          <input type="hidden" name="creatorId" value={r.creatorId} />
          <input type="hidden" name="back" value={back} />
          <Button variant="secondary" size="sm" disabled={invited}>
            {invited ? "Invite requested" : "Request invite"}
          </Button>
        </form>
        <span className="ml-auto self-center text-xs text-muted">
          {d.reachable ? "Reachable by email" : "No public email: we can't contact this creator yet"}
        </span>
      </div>
    </Card>
  );
}
