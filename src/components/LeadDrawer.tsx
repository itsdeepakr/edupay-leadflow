"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  BrainCircuit,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MapPin,
  MessageSquareReply,
  Pencil,
  Phone,
  Save,
  Send,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { EmailTypeBadge, PriorityBadge, SegmentBadge, StatusPill } from "@/components/badges";
import {
  buildGmailComposeUrl,
  buildMailtoUrl,
  cn,
  ensureHttps,
  todayIsoDate,
} from "@/lib/utils";
import {
  EMAIL_TYPES,
  PIPELINE_STATUSES,
  PRIORITIES,
  SEGMENTS,
  type EmailType,
  type Lead,
  type PipelineStatus,
  type Priority,
  type Segment,
} from "@/types/lead";

const PROGRESSION_FLOW: PipelineStatus[] = [
  "New Lead",
  "Draft Ready",
  "Email Sent",
  "Replied",
  "Demo Scheduled",
  "Negotiation",
  "Won",
];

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
  const [editingDetails, setEditingDetails] = useState(false);

  // Full lead fields
  const [form, setForm] = useState<Partial<Lead>>({});
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [notes, setNotes] = useState("");
  const [demoDate, setDemoDate] = useState("");

  const [savingDetails, setSavingDetails] = useState(false);
  const [savingEdits, setSavingEdits] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [advancingStage, setAdvancingStage] = useState<PipelineStatus | null>(null);
  const [sending, setSending] = useState(false);
  const [scheduling, setScheduling] = useState(false);

  useEffect(() => {
    if (lead) {
      setForm({
        Institution_Name: lead.Institution_Name,
        Segment: lead.Segment,
        Bengaluru_Location: lead.Bengaluru_Location,
        Website: lead.Website,
        Source_URL: lead.Source_URL,
        Decision_Maker: lead.Decision_Maker,
        Role_Title: lead.Role_Title,
        Contact_Email: lead.Contact_Email,
        Email_Type: lead.Email_Type,
        Contact_Phone: lead.Contact_Phone,
        Priority: lead.Priority,
        Pipeline_Status: lead.Pipeline_Status,
        Psychology_Angle: lead.Psychology_Angle,
        Fee_Complexity_Hook: lead.Fee_Complexity_Hook,
      });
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

  const currentFlowIndex = PROGRESSION_FLOW.indexOf(lead.Pipeline_Status);
  const nextStage: PipelineStatus | null =
    currentFlowIndex >= 0 && currentFlowIndex < PROGRESSION_FLOW.length - 1
      ? PROGRESSION_FLOW[currentFlowIndex + 1]
      : null;

  const hasDraftChanges =
    subject !== lead.Email_Subject || body !== lead.Email_Draft_Body;

  const handleStageChange = async (target: PipelineStatus) => {
    if (target === lead.Pipeline_Status) return;
    setAdvancingStage(target);
    try {
      await onPatchLead(
        lead.Lead_ID,
        { Pipeline_Status: target },
        `${lead.Institution_Name} progressed → ${target}.`
      );
    } finally {
      setAdvancingStage(null);
    }
  };

  const handleSaveDetails = async () => {
    setSavingDetails(true);
    try {
      await onPatchLead(
        lead.Lead_ID,
        {
          ...form,
          Next_Action_Date: demoDate || lead.Next_Action_Date,
        },
        `Saved updated details for ${lead.Lead_ID}.`
      );
      setEditingDetails(false);
    } finally {
      setSavingDetails(false);
    }
  };

  const handleSaveDraft = async () => {
    setSavingEdits(true);
    try {
      await onPatchLead(
        lead.Lead_ID,
        { Email_Subject: subject, Email_Draft_Body: body },
        `Saved outreach edits for ${lead.Lead_ID}.`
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
    await handleStageChange("Replied");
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

  const updateField = <K extends keyof Lead>(key: K, value: Lead[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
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
        <div className="border-b border-[#E8E1D9] bg-[#FFFFFF] px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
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
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditingDetails((prev) => !prev)}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition",
                  editingDetails
                    ? "border-[#9B1C2E] bg-[#9B1C2E] text-white"
                    : "border-[#E8E1D9] bg-[#FAF8F4] text-[#1E191A] hover:border-[#D8CDC0]"
                )}
              >
                <Pencil className="h-3.5 w-3.5" />
                {editingDetails ? "Cancel Edit" : "Edit Lead"}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="rounded-lg p-2 text-[#92878A] transition hover:bg-[#FAF8F4] hover:text-[#1E191A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Interactive Stage Progression Stepper */}
          <div className="mt-4 rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-2.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E6366]">
                Pipeline Progression (click any stage)
              </span>
              <div className="flex items-center gap-1.5">
                {lead.Pipeline_Status !== "Lost" && (
                  <button
                    type="button"
                    disabled={advancingStage !== null}
                    onClick={() => handleStageChange("Lost")}
                    className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-[#6E6366] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                  >
                    Mark Lost
                  </button>
                )}
                {nextStage && (
                  <button
                    type="button"
                    disabled={advancingStage !== null}
                    onClick={() => handleStageChange(nextStage)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#9B1C2E] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#7D1524] disabled:opacity-60"
                  >
                    {advancingStage === nextStage ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <ArrowRight className="h-3 w-3" />
                    )}
                    Advance to {nextStage}
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {PROGRESSION_FLOW.map((stage, idx) => {
                const isActive = lead.Pipeline_Status === stage;
                const isDone = currentFlowIndex > idx;
                return (
                  <div key={stage} className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={advancingStage !== null}
                      onClick={() => handleStageChange(stage)}
                      className={cn(
                        "inline-flex min-h-[28px] items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-semibold transition",
                        isActive
                          ? "border-[#9B1C2E] bg-[#9B1C2E] text-white shadow-sm"
                          : isDone
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]"
                          : "border-[#E8E1D9] bg-[#FFFFFF] text-[#6E6366] hover:border-[#9B1C2E]/40 hover:text-[#9B1C2E]"
                      )}
                    >
                      {isDone && <Check className="h-3 w-3" />}
                      {advancingStage === stage ? "…" : stage}
                    </button>
                    {idx < PROGRESSION_FLOW.length - 1 && (
                      <ChevronRight className="h-3 w-3 shrink-0 text-[#C8BDB2]" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Full Inline Lead Editor */}
          {editingDetails ? (
            <div className="space-y-4 rounded-2xl border-2 border-[#EBC8CE] bg-[#FFFFFF] p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#9B1C2E]">
                  Edit Lead Fields ({lead.Lead_ID})
                </h3>
                <span className="text-[11px] text-[#6E6366]">
                  Syncs all 20 columns to Sheet
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Institution Name
                  </label>
                  <input
                    type="text"
                    value={form.Institution_Name || ""}
                    onChange={(e) => updateField("Institution_Name", e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Segment
                  </label>
                  <select
                    value={form.Segment || "K-12 School"}
                    onChange={(e) => updateField("Segment", e.target.value as Segment)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-2.5 text-xs text-[#1E191A]"
                  >
                    {SEGMENTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Bengaluru Location
                  </label>
                  <input
                    type="text"
                    value={form.Bengaluru_Location || ""}
                    onChange={(e) => updateField("Bengaluru_Location", e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Decision Maker Name
                  </label>
                  <input
                    type="text"
                    value={form.Decision_Maker || ""}
                    onChange={(e) => updateField("Decision_Maker", e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Role Title
                  </label>
                  <input
                    type="text"
                    value={form.Role_Title || ""}
                    onChange={(e) => updateField("Role_Title", e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={form.Contact_Email || ""}
                    onChange={(e) => updateField("Contact_Email", e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Email Type
                  </label>
                  <select
                    value={form.Email_Type || "Official Dept"}
                    onChange={(e) => updateField("Email_Type", e.target.value as EmailType)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-2.5 text-xs text-[#1E191A]"
                  >
                    {EMAIL_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    value={form.Contact_Phone || ""}
                    onChange={(e) => updateField("Contact_Phone", e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Priority
                  </label>
                  <select
                    value={form.Priority || "Medium"}
                    onChange={(e) => updateField("Priority", e.target.value as Priority)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-2.5 text-xs text-[#1E191A]"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Pipeline Status
                  </label>
                  <select
                    value={form.Pipeline_Status || "New Lead"}
                    onChange={(e) =>
                      updateField("Pipeline_Status", e.target.value as PipelineStatus)
                    }
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-2.5 text-xs text-[#1E191A]"
                  >
                    {PIPELINE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Psychology Angle
                  </label>
                  <input
                    type="text"
                    value={form.Psychology_Angle || ""}
                    onChange={(e) => updateField("Psychology_Angle", e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Website URL
                  </label>
                  <input
                    type="text"
                    value={form.Website || ""}
                    onChange={(e) => updateField("Website", e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Source URL
                  </label>
                  <input
                    type="text"
                    value={form.Source_URL || ""}
                    onChange={(e) => updateField("Source_URL", e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-[#6E6366]">
                    Fee Complexity Hook
                  </label>
                  <textarea
                    rows={3}
                    value={form.Fee_Complexity_Hook || ""}
                    onChange={(e) => updateField("Fee_Complexity_Hook", e.target.value)}
                    className="w-full rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-3 py-2 text-xs text-[#1E191A]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingDetails(false)}
                  className="h-9 rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] px-3.5 text-xs font-semibold text-[#1E191A]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveDetails}
                  disabled={savingDetails}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#9B1C2E] px-4 text-xs font-semibold text-white hover:bg-[#7D1524] disabled:opacity-60"
                >
                  {savingDetails ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Lead Details
                </button>
              </div>
            </div>
          ) : (
            <>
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
            </>
          )}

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
                rows={8}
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
                Save Draft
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E1D9] bg-[#FAF8F4] px-5 py-3.5 sm:px-6">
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
