import { Button, Container, Input } from "../../components/ui";
import { removalAction } from "../actions";

type P = { code?: string; handle?: string; sent?: string; error?: string };

export default async function Remove({ searchParams }: { searchParams: Promise<P> }) {
  const { code, handle, sent, error } = await searchParams;
  return (
    <Container className="pt-16">
      <div className="max-w-xl">
        <h1 className="text-3xl font-semibold tracking-tighter">Remove a profile</h1>
        <p className="mt-3 text-sm text-muted">
          We only store public Instagram fields. Ask us to delete a profile and we will block it from being added again.
          Requests are handled within 7 days.
        </p>

        {code ? (
          <div className="mt-8 rounded-lg border border-line bg-subtle p-5 text-sm">
            <p>Add this code anywhere in the bio of <b>@{handle}</b>, then leave it there until we confirm removal:</p>
            <p className="mt-3 font-mono text-lg tracking-wide">{code}</p>
            <p className="mt-3 text-muted">We check the bio by hand for now, so confirmation can take up to 7 days.</p>
          </div>
        ) : sent ? (
          <div className="mt-8 rounded-lg border border-line bg-subtle p-5 text-sm">
            Request received. We review these by hand: if the profile lists a public business email, we will write to
            it within 7 days to confirm. If it does not, use the bio-code option instead.
          </div>
        ) : (
          <form action={removalAction} className="mt-8 space-y-3">
            <label className="block text-sm font-medium" htmlFor="username">Instagram handle</label>
            <Input id="username" name="username" required placeholder="@yourname" />
            <fieldset className="space-y-1 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name="method" value="bio_code" defaultChecked /> Prove it with a code in my bio</label>
              <label className="flex items-center gap-2"><input type="radio" name="method" value="business_email" /> Send a code to my public business email</label>
            </fieldset>
            <Button>Request removal</Button>
            {error && <p className="text-sm text-danger">{error}</p>}
          </form>
        )}
      </div>
    </Container>
  );
}
