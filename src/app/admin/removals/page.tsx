import { db } from "../../../lib/db";
import { listOpenRequests } from "../../../lib/removalOps";
import { Badge, Button, Card, Container } from "../../../components/ui";
import { adminCompleteAction, adminEmailAction } from "../../actions";

export const dynamic = "force-dynamic";

export default async function AdminRemovals() {
  const rows = await listOpenRequests(db);
  const now = Date.now();
  return (
    <Container className="pt-10">
      <h1 className="text-3xl font-semibold tracking-tighter">Removal requests</h1>
      <p className="mt-1 text-sm text-muted">7-day SLA. Confirm only after checking the bio code or the email reply yourself.</p>
      <div className="mt-6 space-y-3">
        {rows.length === 0 && <p className="py-12 text-center text-sm text-muted">No open requests.</p>}
        {rows.map((r) => {
          const age = Math.floor((now - r.createdAt.getTime()) / 86_400_000);
          return (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <b>@{r.username}</b>
                <Badge>{r.verificationMethod === "bio_code" ? "bio code" : "business email"}</Badge>
                <Badge tone={age >= 5 ? "warn" : "neutral"}>{age}d old</Badge>
                {r.emailedAt && <Badge tone="accent">email sent</Badge>}
                <span className="ml-auto font-mono text-sm">{r.code}</span>
              </div>
              <div className="mt-3 flex gap-2">
                {r.verificationMethod === "business_email" && !r.emailedAt && (
                  <form action={adminEmailAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <Button variant="secondary" size="sm">Send email code</Button>
                  </form>
                )}
                <form action={adminCompleteAction}>
                  <input type="hidden" name="id" value={r.id} />
                  <Button size="sm">Confirmed: delete profile</Button>
                </form>
              </div>
            </Card>
          );
        })}
      </div>
    </Container>
  );
}
