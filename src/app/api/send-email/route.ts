import { NextRequest, NextResponse } from "next/server";
import { sendLiveEmail } from "@/lib/mailer";
import { fetchLeadById, updateLeadById } from "@/lib/sheets";
import { buildGmailComposeUrl, buildMailtoUrl, todayIsoDate } from "@/lib/utils";
import type { Lead } from "@/types/lead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      leadId?: string;
      to?: string;
      subject?: string;
      body?: string;
      mode?: "live" | "demo";
      leadSnapshot?: Partial<Lead>;
    };

    const leadId = (body.leadId || "").trim();
    const to = (body.to || "").trim();
    const subject = (body.subject || "").trim();
    const messageBody = (body.body || "").trim();
    const sendMode = body.mode === "live" ? "live" : "demo";
    const snapshot = body.leadSnapshot;

    if (!leadId || !to || !subject || !messageBody) {
      return NextResponse.json(
        { error: "leadId, to, subject, and body are required." },
        { status: 400 }
      );
    }

    const existing = await fetchLeadById(leadId);
    if (!existing.lead && !snapshot) {
      return NextResponse.json({ error: `Lead '${leadId}' not found.` }, { status: 404 });
    }

    const today = todayIsoDate();

    // Safe Demo / Gmail Compose Mode (never sends real external email)
    if (sendMode === "demo") {
      const updated = await updateLeadById(
        leadId,
        {
          Email_Subject: subject,
          Email_Draft_Body: messageBody,
          Pipeline_Status: "Email Sent",
          Last_Updated: today,
        },
        snapshot
      );

      return NextResponse.json({
        success: true,
        mode: "demo",
        message: `Safe Demo Mode: Simulated send to ${to} and updated ${leadId} → Email Sent.`,
        gmailComposeUrl: buildGmailComposeUrl(to, subject, messageBody),
        mailtoUrl: buildMailtoUrl(to, subject, messageBody),
        lead: updated.lead,
      });
    }

    // Live Send Mode (SMTP / Gmail API)
    const sent = await sendLiveEmail({ to, subject, body: messageBody });
    const updated = await updateLeadById(
      leadId,
      {
        Email_Subject: subject,
        Email_Draft_Body: messageBody,
        Pipeline_Status: "Email Sent",
        Last_Updated: today,
      },
      snapshot
    );

    return NextResponse.json({
      success: true,
      mode: "live",
      provider: sent.provider,
      messageId: sent.messageId,
      message: `Email sent via ${sent.provider.toUpperCase()} to ${to} and sheet updated.`,
      lead: updated.lead,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to process outreach email.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
