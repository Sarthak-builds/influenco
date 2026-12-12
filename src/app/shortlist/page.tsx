import Link from "next/link";
import { db } from "../../lib/db";
import { getAccountId } from "../../lib/account";
import { Badge, Button, Card, Container, Textarea } from "../../components/ui";
import { noteAction, shortlistAction } from "../actions";
import type { CardDetails } from "../../lib/masking";

export const dynamic = "force-dynamic";
const usd = (c: number) => `$${Math.round(c / 100).toLocaleString()}`;

export default async function Shortlist() {
  const accountId = await getAccountId();
  const list = accountId
    ? await db.shortlist.findUnique({ where: { accountId }, include: { items: { include: { creator: true }, orderBy: { createdAt: "desc" } } } })
    : null;

  const rows = await Promise.all(
    (list?.items ?? []).map(async (item) => {
      const latest = await db.searchResult.findFirst({
        where: { creatorId: item.creatorId },
        orderBy: { searchRun: { createdAt: "desc" } },
      });
      return { item, latest, details: latest ? (JSON.parse(latest.details) as CardDetails) : null };
    }),
  );

  return (
    <Container className="pt-10">
      <h1 className="text-3xl font-semibold tracking-tighter">Shortlist</h1>
      <p className="mt-1 text-sm text-muted">Creators stay masked until a deal is funded.</p>
      {rows.length === 0 ? (
        <div className="mt-10 rounded-lg border border-dashed border-line p-12 text-center">
          <p className="text-sm text-muted">Nothing shortlisted yet.</p>
          <Link href="/find" className="mt-2 inline-block text-sm underline underline-offset-4">Find creators</Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {rows.map(({ item, latest, details }, i) => (
            <Card key={item.id} className="p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm text-muted">#{i + 1}</span>
                {details && <Badge>{details.band}</Badge>}
                {details?.audienceCountry && <Badge>{details.audienceCountry} audience (est.)</Badge>}
                {latest && <span className="ml-auto text-sm">Fit {Math.round(latest.fitScore ?? 0)} · Estimated {usd(latest.priceLow ?? 0)}–{usd(latest.priceHigh ?? 0)}</span>}
              </div>
              {details && details.tags.length > 0 && (
                <p className="mt-2 font-mono text-xs text-muted">{details.tags.map((t) => `#${t}`).join(" ")}</p>
              )}
              <form action={noteAction} className="mt-3 flex gap-2">
                <input type="hidden" name="creatorId" value={item.creatorId} />
                <Textarea name="note" rows={1} defaultValue={item.note} placeholder="Add a note" />
                <Button variant="secondary" size="sm" className="h-10">Save</Button>
              </form>
              <form action={shortlistAction} className="mt-3">
                <input type="hidden" name="creatorId" value={item.creatorId} />
                <input type="hidden" name="back" value="/shortlist" />
                <Button variant="ghost" size="sm">Remove</Button>
              </form>
            </Card>
          ))}
        </div>
      )}
    </Container>
  );
}
