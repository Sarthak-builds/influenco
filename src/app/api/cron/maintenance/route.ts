import { NextResponse } from "next/server";
import { db } from "../../../../lib/db";
import { cronAuthorized } from "../../../../lib/auth";
import { runMaintenance } from "../../../../lib/removalOps";

export async function GET(req: Request) {
  if (!cronAuthorized(req.headers.get("authorization"), process.env.CRON_SECRET))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await runMaintenance(db));
}
