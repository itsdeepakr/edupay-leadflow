"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  GitBranch,
  KanbanSquare,
  LayoutList,
  Loader2,
  LogOut,
  Mail,
  Radar,
  RefreshCw,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  TableProperties,
  X,
} from "lucide-react";
import { AnalyticsTab } from "@/components/AnalyticsTab";
import { ArchitectureTab } from "@/components/ArchitectureTab";
import { DiscoverModal } from "@/components/DiscoverModal";
import {
  EmailTypeBadge,
  PriorityBadge,
  SegmentBadge,
  StatusPill,
} from "@/components/badges";
import { LeadDrawer } from "@/components/LeadDrawer";
import { SettingsModal } from "@/components/SettingsModal";
import {
  EMAIL_TYPES,
  PIPELINE_STATUSES,
  PRIORITIES,
  SEGMENTS,
  type EmailType,
  type Lead,
  type LeadsApiResponse,
  type PipelineStatus,
  type Priority,
  type Segment,
  type StatsApiResponse,
} from "@/types/lead";
import { cn, formatShortDate } from "@/lib/utils";

type ActiveTab = "pipeline" | "analytics" | "architecture";
type ViewMode = "table" | "kanban";

interface Toast {
  id: string;
  tone: "success" | "error" | "info";
  message: string;
}

const KANBAN_COLUMNS: PipelineStatus[] = [
  "New Lead",
  "Draft Ready",
  "Email Sent",
  "Replied",
  "Demo Scheduled",
  "Negotiation",
  "Won",
  "Lost",
];

export function CommandCenter() {
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<StatsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>("pipeline");
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);

  // Outreach Settings
  const [sendMode, setSendMode] = useState<"demo" | "live">("demo");
  const [rateLimitMs, setRateLimitMs] = useState(1500);

  // Filters
  const [search, setSearch] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<Segment | "All">("All");
  const [statusFilter, setStatusFilter] = useState<PipelineStatus | "All">("All");
  const [priorityFilter, setPriorityFilter] = useState<Priority | "All">("All");
  const [emailTypeFilter, setEmailTypeFilter] = useState<EmailType | "All">("All");

  // Bulk Queue
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);

  // Kanban Drag & Drop
  const [dragLeadId, setDragLeadId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<PipelineStatus | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = useCallback((tone: Toast["tone"], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const fetchData = useCallback(
    async (isManualSync = false) => {
      if (isManualSync) setSyncing(true);
      try {
        const [leadsRes, statsRes] = await Promise.all([
          fetch("/api/leads", { cache: "no-store" }),
          fetch("/api/stats", { cache: "no-store" }),
        ]);
        const leadsJson = (await leadsRes.json()) as LeadsApiResponse & { error?: string };
        const statsJson = (await statsRes.json()) as StatsApiResponse & { error?: string };

        if (!leadsRes.ok) throw new Error(leadsJson.error || "Failed to load leads.");
        if (!statsRes.ok) throw new Error(statsJson.error || "Failed to load stats.");

        setLeads(leadsJson.leads);
        setStats(statsJson);
        if (isManualSync) {
          pushToast(
            "success",
            leadsJson.mode === "google_sheets"
              ? `Synced ${leadsJson.leads.length} lead(s) from Google Sheets.`
              : `Synced ${leadsJson.leads.length} demo lead(s).`
          );
        }
      } catch (err) {
        pushToast("error", err instanceof Error ? err.message : "Sync failed.");
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  const selectedLead = useMemo(
    () => leads.find((l) => l.Lead_ID === selectedLeadId) || null,
    [leads, selectedLeadId]
  );

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (segmentFilter !== "All" && l.Segment !== segmentFilter) return false;
      if (statusFilter !== "All" && l.Pipeline_Status !== statusFilter) return false;
      if (priorityFilter !== "All" && l.Priority !== priorityFilter) return false;
      if (emailTypeFilter !== "All" && l.Email_Type !== emailTypeFilter) return false;
      if (q) {
        const hay = `${l.Lead_ID} ${l.Institution_Name} ${l.Decision_Maker} ${l.Bengaluru_Location} ${l.Contact_Email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, search, segmentFilter, statusFilter, priorityFilter, emailTypeFilter]);

  const draftReadySelected = useMemo(
    () =>
      filteredLeads.filter(
        (l) => selectedIds.has(l.Lead_ID) && l.Pipeline_Status === "Draft Ready"
      ),
    [filteredLeads, selectedIds]
  );

  const refreshStatsOnly = useCallback(async () => {
    try {
      const res = await fetch("/api/stats", { cache: "no-store" });
      if (res.ok) setStats((await res.json()) as StatsApiResponse);
    } catch {
      // ignore transient background refresh error
    }
  }, []);

  const handlePatchLead = useCallback(
    async (leadId: string, updates: Partial<Lead>, toastMsg?: string) => {
      const prevLeads = leads;
      // Optimistic UI update
      setLeads((curr) =>
        curr.map((l) =>
          l.Lead_ID === leadId
            ? { ...l, ...updates, Last_Updated: new Date().toISOString().slice(0, 10) }
            : l
        )
      );

      try {
        const res = await fetch(`/api/leads/${encodeURIComponent(leadId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
        });
        const data = (await res.json()) as { lead?: Lead; error?: string };
        if (!res.ok || !data.lead) {
          throw new Error(data.error || "Failed to update lead in Sheet.");
        }
        setLeads((curr) => curr.map((l) => (l.Lead_ID === leadId ? data.lead! : l)));
        refreshStatsOnly();
        if (toastMsg) pushToast("success", toastMsg);
      } catch (err) {
        setLeads(prevLeads);
        pushToast("error", err instanceof Error ? err.message : "Update failed.");
      }
    },
    [leads, pushToast, refreshStatsOnly]
  );

  const handleSendEmail = useCallback(
    async (lead: Lead, subject: string, body: string) => {
      try {
        const res = await fetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            leadId: lead.Lead_ID,
            to: lead.Contact_Email,
            subject,
            body,
            mode: sendMode,
          }),
        });
        const data = (await res.json()) as {
          message?: string;
          error?: string;
          lead?: Lead;
        };
        if (!res.ok) throw new Error(data.error || "Send failed.");
        if (data.lead) {
          setLeads((curr) =>
            curr.map((l) => (l.Lead_ID === lead.Lead_ID ? data.lead! : l))
          );
        }
        refreshStatsOnly();
        pushToast("success", data.message || `Email processed for ${lead.Institution_Name}.`);
      } catch (err) {
        pushToast("error", err instanceof Error ? err.message : "Email dispatch failed.");
      }
    },
    [pushToast, refreshStatsOnly, sendMode]
  );

  const handleBulkSend = async () => {
    if (draftReadySelected.length === 0) return;
    setBulkSending(true);
    setBulkProgress({ done: 0, total: draftReadySelected.length });

    let successCount = 0;
    for (let i = 0; i < draftReadySelected.length; i++) {
      const lead = draftReadySelected[i];
      await handleSendEmail(lead, lead.Email_Subject, lead.Email_Draft_Body);
      successCount += 1;
      setBulkProgress({ done: i + 1, total: draftReadySelected.length });
      if (i < draftReadySelected.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, rateLimitMs));
      }
    }

    setSelectedIds(new Set());
    setBulkSending(false);
    setBulkProgress(null);
    pushToast(
      "info",
      `Bulk queue completed: ${successCount} draft(s) processed (${(rateLimitMs / 1000).toFixed(1)}s spacing).`
    );
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllDrafts = () => {
    const draftIds = filteredLeads
      .filter((l) => l.Pipeline_Status === "Draft Ready")
      .map((l) => l.Lead_ID);
    const allSelected = draftIds.length > 0 && draftIds.every((id) => selectedIds.has(id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(draftIds));
    }
  };

  const cyclePriority = (lead: Lead) => {
    const order: Priority[] = ["High", "Medium", "Low"];
    const next = order[(order.indexOf(lead.Priority) + 1) % order.length];
    handlePatchLead(lead.Lead_ID, { Priority: next }, `${lead.Lead_ID} priority → ${next}.`);
  };

  const handleDropOnColumn = async (targetStatus: PipelineStatus) => {
    setDragOverCol(null);
    if (!dragLeadId) return;
    const lead = leads.find((l) => l.Lead_ID === dragLeadId);
    setDragLeadId(null);
    if (!lead || lead.Pipeline_Status === targetStatus) return;
    await handlePatchLead(
      lead.Lead_ID,
      { Pipeline_Status: targetStatus },
      `${lead.Institution_Name} moved → ${targetStatus}.`
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Subtle Demo Mode Banner */}
      {stats?.mode === "demo" && (
        <div className="border-b border-amber-200 bg-amber-50/90 px-4 py-2 text-xs text-amber-900">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              {stats.warning ||
                "Demo Mode — Connect Google Sheet in .env.local to sync live Leads_Pipeline rows."}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab("architecture")}
              className="font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
            >
              View Setup & Architecture
            </button>
          </div>
        </div>
      )}

      {/* Executive Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  EduPay LeadFlow
                </h1>
                <span className="hidden rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 sm:inline-flex">
                  Bengaluru PG Outreach
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Education Payment Gateway Sales Command Center
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition",
                sendMode === "demo"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
              )}
            >
              {sendMode === "demo" ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <Mail className="h-3.5 w-3.5" />
              )}
              {sendMode === "demo" ? "Safe Demo Mode" : "Live Send ON"}
            </button>

            <button
              type="button"
              onClick={() => setDiscoverOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Radar className="h-3.5 w-3.5" />
              Discover / Scrape
            </button>

            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={syncing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
              Sync Now
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <Settings2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                router.push("/login");
                router.refresh();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {/* Top KPI Bar */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            {
              label: "Total Leads",
              value: stats?.totalLeads ?? "—",
              sub: stats?.mode === "google_sheets" ? `Tab: ${stats.tabName}` : "Demo dataset",
              accent: "text-slate-900",
            },
            {
              label: "Drafts Ready",
              value: stats?.draftsReady ?? "—",
              sub: "Queued for review",
              accent: "text-indigo-600",
            },
            {
              label: "Emails Sent",
              value: stats?.emailsSent ?? "—",
              sub: `${stats?.repliedCount ?? 0} replied+`,
              accent: "text-sky-600",
            },
            {
              label: "Demos Scheduled",
              value: stats?.demosScheduled ?? "—",
              sub: `${stats?.wonCount ?? 0} won`,
              accent: "text-violet-600",
            },
            {
              label: "Direct vs. Dept",
              value: stats ? `${stats.directEmails} / ${stats.deptEmails}` : "—",
              sub: "Direct / Official Dept",
              accent: "text-emerald-600",
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-card"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {kpi.label}
              </p>
              <p className={cn("mt-1.5 text-2xl font-bold tracking-tight", kpi.accent)}>
                {kpi.value}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{kpi.sub}</p>
            </div>
          ))}
        </section>

        {/* Workspace Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-card">
            <button
              type="button"
              onClick={() => setActiveTab("pipeline")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition",
                activeTab === "pipeline"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <TableProperties className="h-4 w-4" />
              Pipeline Workspace
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("analytics")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition",
                activeTab === "analytics"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <BarChart3 className="h-4 w-4" />
              Analytics
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("architecture")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition",
                activeTab === "architecture"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              )}
            >
              <GitBranch className="h-4 w-4" />
              How It Works
            </button>
          </div>

          {activeTab === "pipeline" && (
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-card">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition",
                    viewMode === "table"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("kanban")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition",
                    viewMode === "kanban"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  <KanbanSquare className="h-3.5 w-3.5" />
                  Kanban
                </button>
              </div>
            </div>
          )}
        </div>

        {/* PIPELINE TAB */}
        {activeTab === "pipeline" && (
          <div className="space-y-4">
            {/* Filters & Search */}
            <div className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-card md:grid-cols-2 lg:grid-cols-[1.6fr_repeat(4,1fr)]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search institution, decision maker, email..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <select
                value={segmentFilter}
                onChange={(e) => setSegmentFilter(e.target.value as Segment | "All")}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="All">All Segments</option>
                {SEGMENTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as PipelineStatus | "All")}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="All">All Statuses</option>
                {PIPELINE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as Priority | "All")}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="All">All Priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                value={emailTypeFilter}
                onChange={(e) => setEmailTypeFilter(e.target.value as EmailType | "All")}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="All">All Email Types</option>
                {EMAIL_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Bulk Outreach Queue Bar */}
            {draftReadySelected.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-900">
                  <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                  {draftReadySelected.length} Draft Ready lead(s) selected for bulk outreach
                  queue
                  {bulkProgress && (
                    <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] text-indigo-700">
                      {bulkProgress.done}/{bulkProgress.total}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkSend}
                    disabled={bulkSending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {bulkSending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    {sendMode === "demo"
                      ? `Simulate Batch (${(rateLimitMs / 1000).toFixed(1)}s spacing)`
                      : `Send Batch Live`}
                  </button>
                </div>
              </div>
            )}

            {/* Loading State */}
            {loading ? (
              <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-14 text-sm text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
                Loading Leads_Pipeline…
              </div>
            ) : viewMode === "table" ? (
              /* RESPONSIVE MOBILE CARDS (<768px) + DESKTOP TABLE (>=768px) */
              <div className="space-y-3 md:space-y-0">
                {/* Mobile Card Stack */}
                <div className="space-y-3 md:hidden">
                  {filteredLeads.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-white px-5 py-10 text-center text-sm text-slate-500">
                      No leads match your current filters.
                    </div>
                  ) : (
                    filteredLeads.map((lead) => (
                      <div
                        key={`card-${lead.Lead_ID}`}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-card"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-2.5">
                            {lead.Pipeline_Status === "Draft Ready" && (
                              <input
                                type="checkbox"
                                checked={selectedIds.has(lead.Lead_ID)}
                                onChange={() => toggleSelect(lead.Lead_ID)}
                                aria-label={`Select ${lead.Institution_Name}`}
                                className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedLeadId(lead.Lead_ID)}
                              className="min-w-0 text-left"
                            >
                              <span className="font-mono text-[10px] font-semibold text-slate-400">
                                {lead.Lead_ID}
                              </span>
                              <h3 className="text-sm font-bold leading-snug text-slate-900">
                                {lead.Institution_Name}
                              </h3>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {lead.Bengaluru_Location}
                              </p>
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => cyclePriority(lead)}
                            aria-label={`Cycle priority for ${lead.Institution_Name}`}
                          >
                            <PriorityBadge priority={lead.Priority} />
                          </button>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <SegmentBadge segment={lead.Segment} />
                          <EmailTypeBadge type={lead.Email_Type} />
                          {lead.Psychology_Angle && (
                            <span className="inline-flex rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700 ring-1 ring-inset ring-violet-200">
                              {lead.Psychology_Angle}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <select
                            value={lead.Pipeline_Status}
                            onChange={(e) =>
                              handlePatchLead(
                                lead.Lead_ID,
                                { Pipeline_Status: e.target.value as PipelineStatus },
                                `${lead.Lead_ID} status → ${e.target.value}.`
                              )
                            }
                            aria-label={`Status for ${lead.Institution_Name}`}
                            className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800"
                          >
                            {PIPELINE_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setSelectedLeadId(lead.Lead_ID)}
                            className="inline-flex h-10 shrink-0 items-center rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white"
                          >
                            Open Draft
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table View */}
                <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                      <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <th className="w-10 px-3 py-3">
                          <input
                            type="checkbox"
                            aria-label="Select all Draft Ready leads"
                            onChange={toggleSelectAllDrafts}
                            checked={
                              filteredLeads.some((l) => l.Pipeline_Status === "Draft Ready") &&
                              filteredLeads
                                .filter((l) => l.Pipeline_Status === "Draft Ready")
                                .every((l) => selectedIds.has(l.Lead_ID))
                            }
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                        </th>
                        <th className="px-3 py-3">Institution</th>
                        <th className="px-3 py-3">Decision Maker</th>
                        <th className="px-3 py-3">Email</th>
                        <th className="px-3 py-3">Psychology Angle</th>
                        <th className="px-3 py-3">Status (Live)</th>
                        <th className="px-3 py-3">Priority</th>
                        <th className="px-3 py-3">Next Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLeads.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-6 py-10 text-center text-sm text-slate-500">
                            No leads match your current filters.
                          </td>
                        </tr>
                      ) : (
                        filteredLeads.map((lead) => (
                          <tr
                            key={lead.Lead_ID}
                            className="group transition hover:bg-indigo-50/30"
                          >
                            <td className="px-3 py-3">
                              <input
                                type="checkbox"
                                disabled={lead.Pipeline_Status !== "Draft Ready"}
                                checked={selectedIds.has(lead.Lead_ID)}
                                onChange={() => toggleSelect(lead.Lead_ID)}
                                aria-label={`Select ${lead.Institution_Name}`}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600 disabled:opacity-30"
                              />
                            </td>
                            <td
                              onClick={() => setSelectedLeadId(lead.Lead_ID)}
                              className="cursor-pointer px-3 py-3"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] font-semibold text-slate-400">
                                  {lead.Lead_ID}
                                </span>
                                <span className="font-semibold text-slate-900 group-hover:text-indigo-700">
                                  {lead.Institution_Name}
                                </span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <SegmentBadge segment={lead.Segment} />
                                <span className="text-[11px] text-slate-500">
                                  {lead.Bengaluru_Location}
                                </span>
                              </div>
                            </td>
                            <td
                              onClick={() => setSelectedLeadId(lead.Lead_ID)}
                              className="cursor-pointer px-3 py-3"
                            >
                              <p className="font-medium text-slate-800">
                                {lead.Decision_Maker || "—"}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {lead.Role_Title || "—"}
                              </p>
                            </td>
                            <td
                              onClick={() => setSelectedLeadId(lead.Lead_ID)}
                              className="cursor-pointer px-3 py-3"
                            >
                              <p className="text-slate-700">{lead.Contact_Email || "—"}</p>
                              <div className="mt-1">
                                <EmailTypeBadge type={lead.Email_Type} />
                              </div>
                            </td>
                            <td
                              onClick={() => setSelectedLeadId(lead.Lead_ID)}
                              className="cursor-pointer px-3 py-3"
                            >
                              <span className="inline-flex rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-medium text-violet-700 ring-1 ring-inset ring-violet-200">
                                {lead.Psychology_Angle || "—"}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <select
                                value={lead.Pipeline_Status}
                                onChange={(e) =>
                                  handlePatchLead(
                                    lead.Lead_ID,
                                    { Pipeline_Status: e.target.value as PipelineStatus },
                                    `${lead.Lead_ID} status → ${e.target.value}.`
                                  )
                                }
                                aria-label={`Status for ${lead.Institution_Name}`}
                                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
                              >
                                {PIPELINE_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => cyclePriority(lead)}
                                title="Click to cycle priority"
                                className="transition hover:scale-105"
                              >
                                <PriorityBadge priority={lead.Priority} />
                              </button>
                            </td>
                            <td
                              onClick={() => setSelectedLeadId(lead.Lead_ID)}
                              className="cursor-pointer whitespace-nowrap px-3 py-3 text-slate-600"
                            >
                              {formatShortDate(lead.Next_Action_Date)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-500">
                  <span>
                    Showing <strong>{filteredLeads.length}</strong> of{" "}
                    <strong>{leads.length}</strong> institutions
                  </span>
                  <span>Click any row to open the Psychological Outreach Drawer</span>
                </div>
                </div>
              </div>
            ) : (
              /* KANBAN BOARD VIEW (Drag & Drop) */
              <div className="flex gap-3 overflow-x-auto pb-4">
                {KANBAN_COLUMNS.map((colStatus) => {
                  const colLeads = filteredLeads.filter(
                    (l) => l.Pipeline_Status === colStatus
                  );
                  const isOver = dragOverCol === colStatus;
                  return (
                    <div
                      key={colStatus}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverCol(colStatus);
                      }}
                      onDragLeave={() => setDragOverCol(null)}
                      onDrop={() => handleDropOnColumn(colStatus)}
                      className={cn(
                        "flex min-h-[340px] w-72 shrink-0 flex-col rounded-xl border bg-slate-100/70 p-2.5 transition",
                        isOver
                          ? "border-indigo-400 bg-indigo-50/60 ring-2 ring-indigo-200"
                          : "border-slate-200"
                      )}
                    >
                      <div className="mb-2.5 flex items-center justify-between px-1">
                        <StatusPill status={colStatus} />
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                          {colLeads.length}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {colLeads.map((lead) => (
                          <div
                            key={lead.Lead_ID}
                            draggable
                            onDragStart={() => setDragLeadId(lead.Lead_ID)}
                            onDragEnd={() => {
                              setDragLeadId(null);
                              setDragOverCol(null);
                            }}
                            onClick={() => setSelectedLeadId(lead.Lead_ID)}
                            className="cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-card transition hover:border-indigo-300 active:cursor-grabbing"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-mono text-[10px] font-semibold text-slate-400">
                                {lead.Lead_ID}
                              </span>
                              <PriorityBadge priority={lead.Priority} />
                            </div>
                            <h4 className="mt-1 text-xs font-bold text-slate-900">
                              {lead.Institution_Name}
                            </h4>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {lead.Bengaluru_Location} · {lead.Segment}
                            </p>
                            {lead.Psychology_Angle && (
                              <p className="mt-2 inline-flex rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-medium text-violet-700">
                                {lead.Psychology_Angle}
                              </p>
                            )}
                            <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                              <EmailTypeBadge type={lead.Email_Type} />
                              <span>{formatShortDate(lead.Next_Action_Date)}</span>
                            </div>
                          </div>
                        ))}
                        {colLeads.length === 0 && (
                          <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-[11px] text-slate-400">
                            Drop lead here
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ANALYTICS TAB */}
        {activeTab === "analytics" && <AnalyticsTab stats={stats} />}

        {/* ARCHITECTURE TAB */}
        {activeTab === "architecture" && <ArchitectureTab />}
      </main>

      {/* Slide-Over Outreach Drawer */}
      <LeadDrawer
        lead={selectedLead}
        sendMode={sendMode}
        onClose={() => setSelectedLeadId(null)}
        onPatchLead={handlePatchLead}
        onSendEmail={handleSendEmail}
      />

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        sendMode={sendMode}
        rateLimitMs={rateLimitMs}
        stats={stats}
        onClose={() => setSettingsOpen(false)}
        onChangeSendMode={setSendMode}
        onChangeRateLimitMs={setRateLimitMs}
      />

      {/* Live Website Scraper & Discovery Modal */}
      <DiscoverModal
        open={discoverOpen}
        sheetsMode={stats?.mode === "google_sheets" ? "google_sheets" : "demo"}
        onClose={() => setDiscoverOpen(false)}
        onDiscovered={(addedLeads, message) => {
          if (addedLeads.length > 0) {
            setLeads((prev) => [...addedLeads, ...prev]);
          }
          refreshStatsOnly();
          pushToast("success", message);
        }}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg",
              toast.tone === "success" && "border-emerald-200 bg-emerald-50 text-emerald-900",
              toast.tone === "error" && "border-rose-200 bg-rose-50 text-rose-900",
              toast.tone === "info" && "border-indigo-200 bg-indigo-50 text-indigo-900"
            )}
          >
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
