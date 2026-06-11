import { NextResponse } from "next/server";

import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Health check usado pelo deploy (scripts/deploy-production.sh). */
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      sha: process.env.GIT_COMMIT_SHA ?? "dev",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "database unreachable" },
      { status: 503 },
    );
  }
}
