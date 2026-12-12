import { Badge, Button, Container, Input } from "../../components/ui";
import { waitlistAction } from "../actions";

export default async function Creators({ searchParams }: { searchParams: Promise<{ joined?: string; error?: string }> }) {
  const { joined, error } = await searchParams;
  return (
    <Container className="pt-16">
      <div className="max-w-xl">
        <Badge tone="accent">Early access</Badge>
        <h1 className="mt-4 text-4xl font-semibold tracking-tighter">Get found by founders who pay.</h1>
        <p className="mt-4 text-muted">
          Founders use CollabDesk to find creators for paid collaborations. Join the waitlist to claim your profile
          when it opens, set your own rates and get discovered.
        </p>

        {joined ? (
          <div className="mt-8 rounded-lg border border-line bg-subtle p-5 text-sm">
            You are on the list. We will email you when claiming opens. Nothing else is sent.
          </div>
        ) : (
          <form action={waitlistAction} className="mt-8 space-y-3">
            <label className="block text-sm font-medium" htmlFor="email">Email</label>
            <Input id="email" name="email" type="email" required placeholder="you@example.com" />
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-sm font-medium" htmlFor="handle">Instagram handle (optional)</label>
                <Input id="handle" name="handle" placeholder="@yourname" />
              </div>
              <div>
                <label className="block text-sm font-medium" htmlFor="country">Country</label>
                <Input id="country" name="country" maxLength={2} placeholder="US" className="uppercase" />
              </div>
            </div>
            <Button>Join the waitlist</Button>
            {error && <p className="text-sm text-danger">{error}</p>}
          </form>
        )}

        <ul className="mt-12 space-y-3 text-sm text-muted">
          <li><b className="text-fg">You set the rate.</b> Founders see estimates until you set your own.</li>
          <li><b className="text-fg">Your handle stays private</b> until a founder commits to a booking.</li>
          <li><b className="text-fg">Not on the list?</b> You can ask us to remove any public profile data about you <a className="underline underline-offset-4" href="/remove">here</a>.</li>
        </ul>
      </div>
    </Container>
  );
}
