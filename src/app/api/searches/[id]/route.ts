import { NextResponse } from "next/server";
import { db } from "../../../../lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const run = await db.searchRun.findUnique({
    where: { id },
    include: { results: { orderBy: { fitScore: "desc" } } },
  });
  if (!run) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({
    id: run.id,
    status: run.status,
    stage: run.stage,
    progress: run.progress,
    error: run.error,
    costCents: run.costCents,
    results: run.results.map((r) => ({
      creatorId: r.creatorId, // opaque id: handles stay masked until a deal is funded (ADR 0003)
      fitScore: r.fitScore,
      reasons: JSON.parse(r.reasons),
      priceLow: r.priceLow,
      priceHigh: r.priceHigh,
      ...JSON.parse(r.details),
    })),
  });
}
