import { NextResponse } from "next/server";
import { getEmailConfigStatus } from "@/lib/mailer";
import { fetchAllLeads } from "@/lib/sheets";
import {
  PIPELINE_STATUSES,
  SEGMENTS,
  type StatsApiResponse,
} from "@/types/lead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await fetchAllLeads();
    const emailStatus = getEmailConfigStatus();
    const leads = data.leads;

    const draftsReady = leads.filter((l) => l.Pipeline_Status === "Draft Ready").length;
    const emailsSent = leads.filter((l) =>
      ["Email Sent", "Replied", "Demo Scheduled", "Negotiation", "Won"].includes(
        l.Pipeline_Status
      )
    ).length;
    const demosScheduled = leads.filter((l) =>
      ["Demo Scheduled", "Negotiation", "Won"].includes(l.Pipeline_Status)
    ).length;
    const repliedCount = leads.filter((l) =>
      ["Replied", "Demo Scheduled", "Negotiation", "Won"].includes(l.Pipeline_Status)
    ).length;
    const wonCount = leads.filter((l) => l.Pipeline_Status === "Won").length;
    const directEmails = leads.filter((l) => l.Email_Type === "Direct").length;
    const deptEmails = leads.filter((l) => l.Email_Type !== "Direct").length;

    const bySegment = SEGMENTS.map((segment) => {
      const segLeads = leads.filter((l) => l.Segment === segment);
      return {
        segment,
        count: segLeads.length,
        highPriority: segLeads.filter((l) => l.Priority === "High").length,
      };
    });

    const byStatus = PIPELINE_STATUSES.map((status) => ({
      status,
      count: leads.filter((l) => l.Pipeline_Status === status).length,
    }));

    const payload: StatsApiResponse = {
      mode: data.mode,
      emailConfigured: emailStatus.configured,
      emailProvider: emailStatus.provider,
      spreadsheetId: data.spreadsheetId,
      tabName: data.tabName,
      totalLeads: leads.length,
      draftsReady,
      emailsSent,
      demosScheduled,
      repliedCount,
      wonCount,
      directEmails,
      deptEmails,
      bySegment,
      byStatus,
      lastSyncedAt: data.lastSyncedAt,
      warning: data.warning,
    };

    return NextResponse.json(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to compute stats.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
