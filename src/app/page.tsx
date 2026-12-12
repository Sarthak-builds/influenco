import Link from "next/link";
import { Badge, buttonClass, Card, Container } from "../components/ui";

const STEPS = [
  { n: "01", t: "Describe your product", d: "Paste a few sentences. We turn it into the hashtags and topics creators in your niche actually use." },
  { n: "02", t: "Get a ranked list", d: "Every creator gets a fit score with plain reasons, so you can see why they rank where they do." },
  { n: "03", t: "Know what to pay", d: "Each card shows an estimated price range for a post, based on followers, engagement and market rates." },
];

const FEATURES = [
  { t: "Built for small creators", d: "Nano and micro creators (under 100k) are the default. They cost less and answer more." },
  { t: "Honest about uncertainty", d: "Prices are labeled Estimated. Unusual engagement is flagged, never called fake, and never hidden." },
  { t: "Private by design", d: "Cards show metrics and topics, not handles. We only keep public profile data, and anyone can ask us to remove theirs." },
  { t: "Fast to read", d: "Engagement against the creator's size band, posting cadence, audience country and recent caption excerpts, on one card." },
];

const FAQ = [
  { q: "Where does the data come from?", a: "Public Instagram data collected through a vendor, for now. Creators who join can connect their account so numbers become verified." },
  { q: "How accurate are the prices?", a: "They are estimates from follower count, engagement and rate tables, not quotes. They will get better as real rates come in from creators." },
  { q: "Can I contact a creator?", a: "You can request an invite. We email the creator only if their profile lists a public business email, and we show you how many requests were actually reachable." },
  { q: "What does it cost?", a: "Free during early access, up to 3 searches a day." },
];

function ExampleCard() {
  return (
    <Card className="p-5 text-left shadow-[0_8px_30px_rgb(0_0_0/0.06)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted">#1</span>
            <Badge>micro</Badge>
            <Badge>US audience (est.)</Badge>
          </div>
          <p className="mt-2 text-sm">posts about 100% of your keywords · engagement 2.0x the micro average</p>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted">Fit</div>
          <div className="text-2xl font-semibold tracking-tight">94</div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
        {[["Followers", "24k"], ["Engagement", "6.1% (2.0x band)"], ["Posts / week", "2.3"], ["Estimated price", "$270–$500"]].map(([l, v]) => (
          <div key={l}><div className="text-xs text-muted">{l}</div><div className="font-mono text-sm">{v}</div></div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {["yoga", "wellness", "morningroutine"].map((t) => (
          <span key={t} className="rounded border border-line bg-subtle px-1.5 py-0.5 font-mono text-xs text-muted">#{t}</span>
        ))}
      </div>
    </Card>
  );
}

export default function Landing() {
  return (
    <>
      <Container className="pt-20 text-center sm:pt-28">
        <Badge tone="accent">Early access · free</Badge>
        <h1 className="mx-auto mt-6 max-w-3xl text-5xl font-semibold tracking-tighter sm:text-6xl">
          Find the creators who fit your product. Know what to pay.
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
          Describe your product and get a ranked, priced list of Instagram creators for paid collaborations, in minutes.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/find" className={buttonClass("primary")}>Find creators</Link>
          <Link href="/creators" className={buttonClass("secondary")}>I am a creator</Link>
        </div>
        <div className="mx-auto mt-16 max-w-2xl">
          <p className="mb-3 text-xs uppercase tracking-wider text-muted">Example result</p>
          <ExampleCard />
        </div>
      </Container>

      <Container className="mt-28">
        <h2 className="text-3xl font-semibold tracking-tighter">How it works</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {STEPS.map((s) => (
            <Card key={s.n} className="p-5">
              <div className="font-mono text-sm text-muted">{s.n}</div>
              <h3 className="mt-3 font-medium">{s.t}</h3>
              <p className="mt-2 text-sm text-muted">{s.d}</p>
            </Card>
          ))}
        </div>
      </Container>

      <Container className="mt-24">
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.t} className="border-t border-line pt-4">
              <h3 className="font-medium">{f.t}</h3>
              <p className="mt-2 text-sm text-muted">{f.d}</p>
            </div>
          ))}
        </div>
      </Container>

      <Container className="mt-24">
        <h2 className="text-3xl font-semibold tracking-tighter">Questions</h2>
        <div className="mt-6 divide-y divide-line border-y border-line">
          {FAQ.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
                {f.q}<span className="text-muted transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 max-w-2xl text-sm text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </Container>

      <Container className="mt-24">
        <div className="rounded-xl border border-line bg-subtle p-10 text-center">
          <h2 className="text-3xl font-semibold tracking-tighter">Try it on your product</h2>
          <p className="mt-2 text-muted">Three free searches a day.</p>
          <Link href="/find" className={`${buttonClass("primary")} mt-6`}>Find creators</Link>
        </div>
      </Container>
    </>
  );
}
