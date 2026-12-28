import { NextRequest, NextResponse } from "next/server";
import { createLead, fetchAllLeads } from "@/lib/sheets";
import type { Lead } from "@/types/lead";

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

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<Lead>;
    if (!body.Institution_Name || !String(body.Institution_Name).trim()) {
      return NextResponse.json(
        { error: "Institution_Name is required." },
        { status: 400 }
      );
    }
    const result = await createLead(body);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create lead.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
