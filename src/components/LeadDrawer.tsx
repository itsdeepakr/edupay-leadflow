"use client";

import { useEffect, useState } from "react";
import {
  BrainCircuit,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MapPin,
  MessageSquareReply,
  Phone,
  Save,
  Send,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { EmailTypeBadge, PriorityBadge, SegmentBadge, StatusPill } from "@/components/badges";
import { buildGmailComposeUrl, buildMailtoUrl, ensureHttps, todayIsoDate } from "@/lib/utils";
import type { Lead } from "@/types/lead";

interface LeadDrawerProps {
  lead: Lead | null;
  sendMode: "demo" | "live";
  onClose: () => void;
  onPatchLead: (leadId: string, updates: Partial<Lead>, toastMsg?: string) => Promise<void>;
  onSendEmail: (lead: Lead, subject: string, body: string) => Promise<void>;
}

export function LeadDrawer({
  lead,
  sendMode,
  onClose,
  onPatchLead,
  onSendEmail,
}: LeadDrawerProps) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [notes, setNotes] = useState("");
  const [demoDate, setDemoDate] = useState("");
  const [savingEdits, setSavingEdits] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [sending, setSending] = useState(false);
  const [scheduling, setScheduling] = useState(false);

  useEffect(() => {
    if (lead) {
      setSubject(lead.Email_Subject);
      setBody(lead.Email_Draft_Body);
      setNotes(lead.Demo_Notes);
      setDemoDate(lead.Next_Action_Date || todayIsoDate());
    }
  }, [lead]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (lead) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lead, onClose]);

  if (!lead) return null;

  const hasDraftChanges =
    subject !== lead.Email_Subject || body !== lead.Email_Draft_Body;

  const handleSaveDraft = async () => {
    setSavingEdits(true);
    try {
      await onPatchLead(
        lead.Lead_ID,
        { Email_Subject: subject, Email_Draft_Body: body },
        `Saved outreach edits for ${lead.Lead_ID} to Sheet.`
      );
    } finally {
      setSavingEdits(false);
    }
  };

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      await onPatchLead(
        lead.Lead_ID,
        { Demo_Notes: notes },
        `Updated Demo_Notes for ${lead.Lead_ID}.`
      );
    } finally {
      setSavingNotes(false);
    }
  };

  const handleMarkReplied = async () => {
    await onPatchLead(
      lead.Lead_ID,
      { Pipeline_Status: "Replied" },
      `${lead.Institution_Name} marked as Replied.`
    );
  };

  const handleScheduleDemo = async () => {
    setScheduling(true);
    try {
      await onPatchLead(
        lead.Lead_ID,
        {
          Pipeline_Status: "Demo Scheduled",
          Next_Action_Date: demoDate || todayIsoDate(),
        },
        `Demo scheduled for ${lead.Institution_Name} on ${demoDate || todayIsoDate()}.`
      );
    } finally {
      setScheduling(false);
    }
  };

  const handleSend = async () => {
    setSending(true);
    try {
      await onSendEmail(lead, subject, body);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#1E191A]/40 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label={`${lead.Institution_Name} outreach drawer`}
        className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-[#FFFEFC] shadow-drawer"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E8E1D9] bg-[#FFFFFF] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#F4F0E8] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#6E6366]">
                {lead.Lead_ID}
              </span>
              <SegmentBadge segment={lead.Segment} />
              <PriorityBadge priority={lead.Priority} />
              <StatusPill status={lead.Pipeline_Status} />
            </div>
            <h2 className="mt-2 text-lg font-semibold text-[#1E191A]">
              {lead.Institution_Name}
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[#6E6366]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {lead.Bengaluru_Location}, Bengaluru
              </span>
              {lead.Website && (
                <a
                  href={ensureHttps(lead.Website)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#9B1C2E] hover:underline"
                >
                  <Globe className="h-3.5 w-3.5" />
                  Website
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {lead.Source_URL && (
                <a
                  href={ensureHttps(lead.Source_URL)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#6E6366] hover:text-[#9B1C2E] hover:underline"
                >
                  Source URL
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-2 text-[#92878A] transition hover:bg-[#FAF8F4] hover:text-[#1E191A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Verified Contact Card */}
          <div className="rounded-2xl border border-[#E8E1D9] bg-[#FAF8F4] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#6E6366]">
                <UserCheck className="h-4 w-4 text-[#9B1C2E]" />
                Decision Maker Contact
              </div>
              <EmailTypeBadge type={lead.Email_Type} />
            </div>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <div>
                <p className="text-sm font-semibold text-[#1E191A]">
                  {lead.Decision_Maker || "Administration Office"}
                </p>
                <p className="text-xs text-[#6E6366]">{lead.Role_Title || "—"}</p>
              </div>
              <div className="space-y-1 text-xs text-[#1E191A]">
                <p className="flex items-center gap-1.5 break-all">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#92878A]" />
                  {lead.Contact_Email || "—"}
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#92878A]" />
                  {lead.Contact_Phone || "—"}
                </p>
              </div>
            </div>
          </div>

          {/* Fee Complexity Hook & Psychology Angle */}
          <div className="rounded-2xl border border-[#EBC8CE] bg-[#FBF0F2] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9B1C2E]">
                <Sparkles className="h-4 w-4" />
                Fee Complexity Hook
              </div>
              {lead.Psychology_Angle && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#EBC8CE] bg-[#FFFFFF] px-2.5 py-0.5 text-xs font-semibold text-[#9B1C2E]">
                  <BrainCircuit className="h-3.5 w-3.5" />
                  {lead.Psychology_Angle}
                </span>
              )}
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#1E191A]">
              {lead.Fee_Complexity_Hook || "No complexity hook recorded yet."}
            </p>
          </div>

          {/* Quick Actions: Mark Replied + Schedule Demo */}
          <div className="grid gap-3 rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-4 sm:grid-cols-[auto_1fr] sm:items-end">
            <button
              type="button"
              onClick={handleMarkReplied}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 text-xs font-semibold text-[#B45309] transition hover:bg-[#FEF3C7]"
            >
              <MessageSquareReply className="h-4 w-4" />
              Mark Replied
            </button>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[150px] flex-1">
                <label className="mb-1 block text-[11px] font-medium text-[#6E6366]">
                  Next Action / Demo Date
                </label>
                <input
                  type="date"
                  value={demoDate}
                  onChange={(e) => setDemoDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-sm text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none focus:ring-2 focus:ring-[#FBF0F2]"
                />
              </div>
              <button
                type="button"
                onClick={handleScheduleDemo}
                disabled={scheduling}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#9B1C2E] px-3.5 text-xs font-semibold text-white transition hover:bg-[#7D1524] disabled:opacity-60"
              >
                {scheduling ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Calendar className="h-4 w-4" />
                )}
                Schedule Demo
              </button>
            </div>
          </div>

          {/* Editable Outreach Email */}
          <div className="space-y-3 rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#1E191A]">
                Psychological Outreach Draft
              </h3>
              <span
                className={
                  sendMode === "demo"
                    ? "rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-medium text-[#047857] ring-1 ring-[#A7F3D0]"
                    : "rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-medium text-[#B91C1C] ring-1 ring-[#FECACA]"
                }
              >
                {sendMode === "demo" ? "Safe Demo / Compose Mode" : "Live Send Enabled"}
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#6E6366]">
                Email Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 py-2 text-sm font-medium text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none focus:ring-2 focus:ring-[#FBF0F2]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#6E6366]">
                Email Draft Body
              </label>
              <textarea
                rows={9}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full resize-y rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 py-2.5 text-sm leading-relaxed text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none focus:ring-2 focus:ring-[#FBF0F2]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={buildGmailComposeUrl(lead.Contact_Email, subject, body)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs font-medium text-[#1E191A] hover:bg-[#FAF8F4]"
                >
                  Open Gmail Compose
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={buildMailtoUrl(lead.Contact_Email, subject, body)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs font-medium text-[#1E191A] hover:bg-[#FAF8F4]"
                >
                  mailto:
                </a>
              </div>
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={savingEdits || !hasDraftChanges}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#EBC8CE] bg-[#FBF0F2] px-3.5 text-xs font-semibold text-[#9B1C2E] transition hover:bg-[#F6DCE0] disabled:opacity-50"
              >
                {savingEdits ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Edits to Sheet
              </button>
            </div>
          </div>

          {/* Demo & Call Notes */}
          <div className="space-y-2 rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-[#1E191A]">
                Demo & Call Notes
              </label>
              <span className="text-[11px] text-[#92878A]">
                Synced to column S (<code>Demo_Notes</code>)
              </span>
            </div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Log principal objections, ERP integration notes, or split-settlement requirements..."
              className="w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 py-2 text-sm text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none focus:ring-2 focus:ring-[#FBF0F2]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={savingNotes || notes === lead.Demo_Notes}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs font-semibold text-[#1E191A] transition hover:bg-[#FAF8F4] disabled:opacity-50"
              >
                {savingNotes ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#047857]" />
                )}
                Save Notes
              </button>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E1D9] bg-[#FAF8F4] px-6 py-3.5">
          <p className="text-xs text-[#6E6366]">
            Last updated: <span className="font-medium text-[#1E191A]">{lead.Last_Updated}</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] px-4 text-sm font-medium text-[#1E191A] transition hover:bg-[#FAF8F4]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSend}
              disabled={sending || !lead.Contact_Email}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#9B1C2E] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#7D1524] disabled:opacity-60"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {sendMode === "demo" ? "Simulate Send (Safe Demo)" : "Send Live Email"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
