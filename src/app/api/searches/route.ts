import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import { FixtureProvider } from "../../../lib/providers/fixture";
import { executeRun, FREE_COSTS, RunCapError, startRun } from "../../../lib/run";

const split = (s: string) => s.split(/[,\s]+/).map((t) => t.replace(/^#/, "").trim()).filter(Boolean);

export async function POST(req: Request) {
  const isForm = (req.headers.get("content-type") ?? "").includes("form");
  let tags: string[] = [];
  let perCreatorBudgetCents: number | undefined;
  if (isForm) {
    const f = await req.formData();
    tags = split(String(f.get("tags") ?? ""));
  } else {
    const b = await req.json().catch(() => ({}));
    tags = Array.isArray(b.tags) ? b.tags.map(String) : split(String(b.tags ?? ""));
    perCreatorBudgetCents = typeof b.perCreatorBudgetCents === "number" ? b.perCreatorBudgetCents : undefined;
  }
  if (!tags.length) return NextResponse.json({ error: "Provide at least one keyword" }, { status: 400 });

  const jar = await cookies();
  let accountId = jar.get("acct")?.value;
  const isNew = !accountId;
  accountId ??= crypto.randomUUID();

  try {
    const { kind, runId } = await startRun(db, accountId, { tags, perCreatorBudgetCents });
    if (kind === "started") void executeRun(db, new FixtureProvider(), runId, FREE_COSTS);
    const res = isForm
      ? NextResponse.redirect(new URL(`/find?run=${runId}`, req.url), 303)
      : NextResponse.json({ id: runId, cached: kind === "cached" }, { status: 202 });
    if (isNew) res.cookies.set("acct", accountId, { httpOnly: true, sameSite: "lax", maxAge: 31_536_000 });
    return res;
  } catch (e) {
    if (e instanceof RunCapError) return NextResponse.json({ error: e.message }, { status: 429 });
    throw e;
  }
}
