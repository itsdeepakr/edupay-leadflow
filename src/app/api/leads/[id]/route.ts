import { NextRequest, NextResponse } from "next/server";
import { fetchLeadById, updateLeadById } from "@/lib/sheets";
import type { Lead } from "@/types/lead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await fetchLeadById(id);
  if (!result.lead) {
    return NextResponse.json({ error: `Lead '${id}' not found.` }, { status: 404 });
  }
  return NextResponse.json(result);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let updates: Partial<Lead> & { _leadSnapshot?: Partial<Lead> };
  try {
    updates = (await req.json()) as Partial<Lead> & { _leadSnapshot?: Partial<Lead> };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const { _leadSnapshot, ...cleanUpdates } = updates;
  const result = await updateLeadById(id, cleanUpdates, _leadSnapshot);
  if (!result.lead) {
    const status = result.error?.includes("not found") ? 404 : 502;
    return NextResponse.json(
      { error: result.error || "Failed to update lead." },
      { status }
    );
  }

  return NextResponse.json({
    lead: result.lead,
    mode: result.mode,
    updatedAt: new Date().toISOString(),
  });
}
