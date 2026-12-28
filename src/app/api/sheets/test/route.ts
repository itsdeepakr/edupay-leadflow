import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { testAndSyncSheet } from "@/lib/sheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!verifySessionToken(token)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let seedIfEmpty = true;
  try {
    const body = (await req.json()) as { seedIfEmpty?: boolean };
    if (typeof body.seedIfEmpty === "boolean") seedIfEmpty = body.seedIfEmpty;
  } catch {
    // default true
  }

  const result = await testAndSyncSheet(seedIfEmpty);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
