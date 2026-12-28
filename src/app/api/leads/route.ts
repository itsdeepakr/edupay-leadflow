import { NextResponse } from "next/server";
import { fetchAllLeads } from "@/lib/sheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await fetchAllLeads();
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch leads.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
