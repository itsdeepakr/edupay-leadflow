"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  Compass,
  ExternalLink,
  KanbanSquare,
  LayoutGrid,
  LayoutList,
  Loader2,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MoreHorizontal,
  Phone,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  TableProperties,
  Users,
  X,
} from "lucide-react";
import { AddLeadModal } from "@/components/AddLeadModal";
import { AnalyticsTab } from "@/components/AnalyticsTab";
import { ArchitectureTab } from "@/components/ArchitectureTab";
import { DiscoverModal } from "@/components/DiscoverModal";
import { GoogleSheetsCard } from "@/components/GoogleSheetsCard";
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
import { cn, ensureHttps, formatShortDate } from "@/lib/utils";

type NavSection =
  | "overview"
  | "campaigns"
  | "discover"
  | "institutions"
  | "decision-makers"
  | "outreach"
  | "meetings"
  | "analytics"
  | "settings";

type ViewMode = "table" | "kanban";

interface Toast {
  id: string;
  tone: "success" | "error" | "info";
  message: string;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "campaigns", label: "Campaigns", icon: Megaphone },
  { id: "discover", label: "Discover Leads", icon: Compass },
  { id: "institutions", label: "Institutions", icon: Building2 },
  { id: "decision-makers", label: "Decision Makers", icon: Users },
  { id: "outreach", label: "Outreach", icon: Mail },
  { id: "meetings", label: "Meetings", icon: Calendar },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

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

function computeReadinessScore(lead: Lead): number {
  let score = 35;
  // Factor 1: Segment clarity
  if (lead.Segment === "Private University") score += 15;
  else if (lead.Segment === "College") score += 13;
  else score += 10;
  // Factor 2: Fee complexity hook present
  if (lead.Fee_Complexity_Hook && lead.Fee_Complexity_Hook.trim().length > 20) score += 18;
  else if (lead.Fee_Complexity_Hook && lead.Fee_Complexity_Hook.trim().length > 0) score += 10;
  // Factor 3: Email type quality
  if (lead.Email_Type === "Direct") score += 15;
  else if (lead.Contact_Email) score += 8;
  // Factor 4: Outreach draft readiness
  if (lead.Email_Subject && lead.Email_Draft_Body) score += 10;
  // Factor 5: Pipeline momentum
  if (lead.Pipeline_Status === "Won" || lead.Pipeline_Status === "Negotiation") score += 7;
  else if (lead.Pipeline_Status === "Demo Scheduled" || lead.Pipeline_Status === "Replied") score += 6;
  else if (lead.Pipeline_Status === "Email Sent" || lead.Pipeline_Status === "Draft Ready") score += 4;
  return Math.min(100, score);
}

export function CommandCenter() {
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<StatsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>("overview");
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [analyticsSubTab, setAnalyticsSubTab] = useState<"charts" | "architecture">("charts");
  const [campaignsSubTab, setCampaignsSubTab] = useState<"overview" | "architecture">("overview");
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addLeadOpen, setAddLeadOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Outreach Settings
  const [sendMode, setSendMode] = useState<"demo" | "live">("demo");
  const [rateLimitMs, setRateLimitMs] = useState(1500);

  // Filters
  const [search, setSearch] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<Segment | "All">("All");
  const [statusFilter, setStatusFilter] = useState<PipelineStatus | "All">("All");
  const [priorityFilter, setPriorityFilter] = useState<Priority | "All">("All");
  const [emailTypeFilter, setEmailTypeFilter] = useState<EmailType | "All">("All");
  const [decisionSearch, setDecisionSearch] = useState("");
  const [decisionTypeFilter, setDecisionTypeFilter] = useState<EmailType | "All">("All");
  const [outreachStatusFilter, setOutreachStatusFilter] = useState<
    "All" | "Draft Ready" | "Email Sent" | "Replied"
  >("All");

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

  const avgReadinessScore = useMemo(() => {
    if (leads.length === 0) return 0;
    const sum = leads.reduce((acc, l) => acc + computeReadinessScore(l), 0);
    return Math.round(sum / leads.length);
  }, [leads]);

  const funnelRows = useMemo(() => {
    const total = leads.length;
    const draftsReady = leads.filter((l) =>
      ["Draft Ready", "Email Sent", "Replied", "Demo Scheduled", "Negotiation", "Won"].includes(
        l.Pipeline_Status
      )
    ).length;
    const emailsSent = leads.filter((l) =>
      ["Email Sent", "Replied", "Demo Scheduled", "Negotiation", "Won"].includes(
        l.Pipeline_Status
      )
    ).length;
    const replied = leads.filter((l) =>
      ["Replied", "Demo Scheduled", "Negotiation", "Won"].includes(l.Pipeline_Status)
    ).length;
    const demos = leads.filter((l) =>
      ["Demo Scheduled", "Negotiation", "Won"].includes(l.Pipeline_Status)
    ).length;
    const won = leads.filter((l) => l.Pipeline_Status === "Won").length;

    const toPct = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0);

    return [
      { label: "Discovered", count: total, pct: total > 0 ? 100 : 0, color: "from-[#9B1C2E] to-[#B32B3E]" },
      { label: "Drafts Ready", count: draftsReady, pct: toPct(draftsReady), color: "from-[#9B1C2E] to-[#C84B5B]" },
      { label: "Emails Sent", count: emailsSent, pct: toPct(emailsSent), color: "from-[#B32B3E] to-[#C84B5B]" },
      { label: "Replied", count: replied, pct: toPct(replied), color: "from-[#B45309] to-[#D97706]" },
      { label: "Demos Scheduled", count: demos, pct: toPct(demos), color: "from-[#7D1524] to-[#9B1C2E]" },
      { label: "Won", count: won, pct: toPct(won), color: "from-[#047857] to-[#10B981]" },
    ];
  }, [leads]);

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

  const decisionMakersList = useMemo(() => {
    const q = decisionSearch.trim().toLowerCase();
    return leads.filter((l) => {
      if (decisionTypeFilter !== "All" && l.Email_Type !== decisionTypeFilter) return false;
      if (q) {
        const hay = `${l.Decision_Maker} ${l.Role_Title} ${l.Institution_Name} ${l.Contact_Email} ${l.Contact_Phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, decisionSearch, decisionTypeFilter]);

  const outreachLeads = useMemo(() => {
    return leads.filter((l) => {
      if (outreachStatusFilter === "All") {
        return ["Draft Ready", "Email Sent", "Replied"].includes(l.Pipeline_Status);
      }
      return l.Pipeline_Status === outreachStatusFilter;
    });
  }, [leads, outreachStatusFilter]);

  const meetingsLeads = useMemo(() => {
    return leads
      .filter((l) => ["Demo Scheduled", "Negotiation", "Won"].includes(l.Pipeline_Status))
      .sort((a, b) => (a.Next_Action_Date || "9999").localeCompare(b.Next_Action_Date || "9999"));
  }, [leads]);

  const draftReadySelected = useMemo(
    () =>
      leads.filter(
        (l) => selectedIds.has(l.Lead_ID) && l.Pipeline_Status === "Draft Ready"
      ),
    [leads, selectedIds]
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
      const currentLead = leads.find((l) => l.Lead_ID === leadId);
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
          body: JSON.stringify({ ...updates, _leadSnapshot: currentLead }),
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
            leadSnapshot: lead,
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

  const toggleSelectAllDrafts = (sourceLeads: Lead[]) => {
    const draftIds = sourceLeads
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

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navigateTo = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeSection)?.label || "Overview";
  const segmentCounts = useMemo(() => {
    const counts: Record<Segment, number> = {
      "K-12 School": 0,
      College: 0,
      "Private University": 0,
    };
    for (const l of leads) {
      counts[l.Segment] = (counts[l.Segment] || 0) + 1;
    }
    return counts;
  }, [leads]);

  const directCount = stats?.directEmails ?? leads.filter((l) => l.Email_Type === "Direct").length;
  const deptCount = stats?.deptEmails ?? leads.filter((l) => l.Email_Type !== "Direct").length;
  const sentCount =
    stats?.emailsSent ??
    leads.filter((l) =>
      ["Email Sent", "Replied", "Demo Scheduled", "Negotiation", "Won"].includes(
        l.Pipeline_Status
      )
    ).length;
  const demosCount =
    stats?.demosScheduled ??
    leads.filter((l) => ["Demo Scheduled", "Negotiation", "Won"].includes(l.Pipeline_Status))
      .length;

  const LiveModeCard = (
    <div className="rounded-2xl border border-[#E8E1D9] bg-[#FAF8F4] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border",
              sendMode === "live"
                ? "border-[#EBC8CE] bg-[#FBF0F2] text-[#9B1C2E]"
                : "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
            )}
          >
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-[#1E191A]">Live Send Mode</p>
            <p className="truncate text-[11px] text-[#6E6366]">
              {sendMode === "live" ? "Emails real contacts" : "Safe demo mode active"}
            </p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={sendMode === "live"}
          aria-label="Toggle live send mode"
          onClick={() => {
            const next = sendMode === "live" ? "demo" : "live";
            setSendMode(next);
            pushToast(
              next === "live" ? "info" : "success",
              next === "live"
                ? "Live Send Mode ON — real emails enabled via SMTP."
                : "Safe Demo Mode active — sends are simulated."
            );
          }}
          className={cn(
            "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide transition",
            sendMode === "live"
              ? "bg-[#9B1C2E] text-white shadow-sm hover:bg-[#7D1524]"
              : "bg-[#E8E1D9] text-[#6E6366] hover:bg-[#D8CDC0]"
          )}
        >
          {sendMode === "live" ? "ON" : "OFF"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1E191A] md:flex">
      {/* Desktop Persistent Left Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-64 shrink-0 flex-col border-r border-[#E8E1D9] bg-[#FFFEFC] md:sticky md:top-0 md:h-screen">
        {/* Brand Header */}
        <div className="flex items-center gap-3 border-b border-[#E8E1D9] px-5 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#9B1C2E] text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-[#1E191A]">
              EduPay LeadFlow
            </p>
            <p className="truncate text-[11px] text-[#6E6366]">
              Bengaluru · Payment Gateway
            </p>
          </div>
        </div>

        {/* 9 Navigation Items */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const countBadge =
              item.id === "outreach"
                ? leads.filter((l) => l.Pipeline_Status === "Draft Ready").length
                : item.id === "meetings"
                ? meetingsLeads.length
                : undefined;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition",
                  isActive
                    ? "bg-[#FBF0F2] font-semibold text-[#9B1C2E]"
                    : "font-medium text-[#6E6366] hover:bg-[#FAF8F4] hover:text-[#1E191A]"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-[#9B1C2E]" : "text-[#92878A]"
                    )}
                  />
                  <span>{item.label}</span>
                </span>
                {countBadge !== undefined && countBadge > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      isActive
                        ? "bg-[#9B1C2E] text-white"
                        : "bg-[#F4F0E8] text-[#6E6366]"
                    )}
                  >
                    {countBadge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Pinned Bottom Live Send Mode Card + Sign Out */}
        <div className="space-y-2.5 border-t border-[#E8E1D9] p-3.5">
          {LiveModeCard}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-transparent px-3 py-2 text-xs font-medium text-[#6E6366] transition hover:border-[#EBC8CE] hover:bg-[#FBF0F2] hover:text-[#9B1C2E]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-[#1E191A]/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#E8E1D9] bg-[#FFFEFC] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E8E1D9] px-4 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#9B1C2E] text-white">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1E191A]">EduPay LeadFlow</p>
                  <p className="text-[11px] text-[#6E6366]">Bengaluru · Payment Gateway</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#6E6366] hover:bg-[#FAF8F4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={cn(
                      "flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
                      isActive
                        ? "bg-[#FBF0F2] font-semibold text-[#9B1C2E]"
                        : "font-medium text-[#6E6366] hover:bg-[#FAF8F4] hover:text-[#1E191A]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        isActive ? "text-[#9B1C2E]" : "text-[#92878A]"
                      )}
                    />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="space-y-2 border-t border-[#E8E1D9] p-3.5">
              {LiveModeCard}
              <button
                type="button"
                onClick={handleSignOut}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#6E6366] hover:border-[#EBC8CE] hover:bg-[#FBF0F2] hover:text-[#9B1C2E]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Ivory Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E8E1D9] bg-[#FFFEFC]/95 px-4 py-3 backdrop-blur md:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] text-[#1E191A]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#9B1C2E] text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-[#1E191A]">{activeNavLabel}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDiscoverOpen(true)}
            aria-label="Discover Bengaluru leads"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#9B1C2E] text-white shadow-sm hover:bg-[#7D1524]"
          >
            <Radar className="h-5 w-5" />
          </button>
        </header>

        {/* Desktop Sticky Workspace Header */}
        <header className="sticky top-0 z-20 hidden border-b border-[#E8E1D9] bg-[#FFFEFC]/95 px-6 py-4 backdrop-blur md:flex md:items-center md:justify-between lg:px-8">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#1E191A]">{activeNavLabel}</h1>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={syncing}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#1E191A] transition hover:border-[#D8CDC0] hover:bg-[#FAF8F4] disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
              Sync Now
            </button>
            <button
              type="button"
              onClick={() => setDiscoverOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#9B1C2E] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#7D1524]"
            >
              <Radar className="h-3.5 w-3.5" />
              Discover Leads
            </button>
          </div>
        </header>

        {/* Subtle Amber Demo Mode Strip */}
        {stats?.mode === "demo" && (
          <div className="border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-xs text-[#92400E] md:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                {stats.warning ||
                  "Demo Mode — Connect Google Sheet in .env.local to sync live Leads_Pipeline rows."}
              </span>
              <button
                type="button"
                onClick={() => setActiveSection("settings")}
                className="font-semibold text-[#92400E] underline underline-offset-2 hover:text-[#78350F]"
              >
                Connect Google Sheet →
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Body */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 pb-24 md:px-6 md:pb-10 lg:px-8">
          {loading ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] py-20 text-sm text-[#6E6366] shadow-card">
              <Loader2 className="h-6 w-6 animate-spin text-[#9B1C2E]" />
              <p className="mt-3">Syncing EduPay LeadFlow command center…</p>
            </div>
          ) : (
            <>
              {/* 1. OVERVIEW */}
              {activeSection === "overview" && (
                <div className="space-y-6">
                  {/* Hero Preset Card */}
                  <section className="rounded-3xl border border-[#E8E1D9] bg-gradient-to-br from-[#FFFFFF] via-[#FFFEFC] to-[#FBF0F2] p-6 shadow-card sm:p-8">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9B1C2E]">
                      Active Campaign Preset · Bengaluru · EduPay Gateway
                    </p>
                    <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[#1E191A] sm:text-3xl">
                      Bengaluru Education Payment Gateway
                    </h2>
                    <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#6E6366] sm:text-base">
                      Unified tuition, admissions, hostel, transport, exam &amp; NRI fee collection
                      with automated split settlements.
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setDiscoverOpen(true)}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#9B1C2E] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#7D1524]"
                      >
                        <Radar className="h-4 w-4" />
                        Discover Bengaluru Leads
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSection("campaigns")}
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] px-5 text-sm font-semibold text-[#1E191A] transition hover:border-[#D8CDC0] hover:bg-[#FAF8F4]"
                      >
                        Manage Campaigns
                      </button>
                    </div>
                  </section>

                  {/* 2×2 KPI Card Grid */}
                  <section className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card">
                      <div className="flex items-start justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6366]">
                          Institutions Discovered
                        </p>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF0F2] text-[#9B1C2E]">
                          <Building2 className="h-4 w-4" />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-bold tracking-tight text-[#1E191A]">
                        {stats?.totalLeads ?? leads.length}
                      </p>
                      <p className="mt-1 text-xs text-[#6E6366]">
                        {stats?.totalLeads ?? leads.length} in pipeline
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card">
                      <div className="flex items-start justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6366]">
                          Decision Makers
                        </p>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#047857]">
                          <Users className="h-4 w-4" />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-bold tracking-tight text-[#1E191A]">
                        {directCount + deptCount}
                      </p>
                      <p className="mt-1 text-xs text-[#6E6366]">
                        {directCount} direct · {deptCount} dept
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card">
                      <div className="flex items-start justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6366]">
                          Avg Readiness Score
                        </p>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#B45309]">
                          <Sparkles className="h-4 w-4" />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-bold tracking-tight text-[#9B1C2E]">
                        {avgReadinessScore}/100
                      </p>
                      <p className="mt-1 text-xs text-[#6E6366]">5-factor rubric</p>
                    </div>

                    <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card">
                      <div className="flex items-start justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6366]">
                          Outreach &amp; Demos
                        </p>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F0E8] text-[#1E191A]">
                          <Calendar className="h-4 w-4" />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-bold tracking-tight text-[#1E191A]">
                        {sentCount} / {demosCount}
                      </p>
                      <p className="mt-1 text-xs text-[#6E6366]">Sent / Scheduled</p>
                    </div>
                  </section>

                  {/* Discovery-to-Outreach Funnel Card */}
                  <section className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-6 shadow-card">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#1E191A]">
                          Discovery-to-Outreach Funnel
                        </h3>
                        <p className="text-xs text-[#6E6366]">
                          Live conversion across all Bengaluru institutions in{" "}
                          <code className="font-mono text-[#9B1C2E]">Leads_Pipeline</code>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSection("analytics");
                          setAnalyticsSubTab("charts");
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#9B1C2E] transition hover:text-[#7D1524]"
                      >
                        Full analytics
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-5 space-y-4">
                      {funnelRows.map((row) => (
                        <div key={row.label}>
                          <div className="mb-1.5 flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#1E191A]">{row.label}</span>
                            <span className="font-mono text-[#6E6366]">
                              {row.count} · {row.pct}%
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F4F0E8]">
                            <div
                              className={cn(
                                "h-full rounded-full bg-gradient-to-r transition-all duration-500",
                                row.color
                              )}
                              style={{ width: `${Math.max(row.pct, row.count > 0 ? 4 : 0)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {/* 2. CAMPAIGNS */}
              {activeSection === "campaigns" && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] p-1 shadow-card">
                      <button
                        type="button"
                        onClick={() => setCampaignsSubTab("overview")}
                        className={cn(
                          "rounded-lg px-4 py-1.5 text-xs font-semibold transition",
                          campaignsSubTab === "overview"
                            ? "bg-[#9B1C2E] text-white"
                            : "text-[#6E6366] hover:text-[#1E191A]"
                        )}
                      >
                        Active Campaign
                      </button>
                      <button
                        type="button"
                        onClick={() => setCampaignsSubTab("architecture")}
                        className={cn(
                          "rounded-lg px-4 py-1.5 text-xs font-semibold transition",
                          campaignsSubTab === "architecture"
                            ? "bg-[#9B1C2E] text-white"
                            : "text-[#6E6366] hover:text-[#1E191A]"
                        )}
                      >
                        How It Works
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDiscoverOpen(true)}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#9B1C2E] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#7D1524]"
                    >
                      <Radar className="h-4 w-4" />
                      Launch Discovery
                    </button>
                  </div>

                  {campaignsSubTab === "architecture" ? (
                    <ArchitectureTab />
                  ) : (
                    <div className="space-y-6">
                      <div className="rounded-3xl border border-[#E8E1D9] bg-[#FFFFFF] p-6 shadow-card">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <span className="inline-flex items-center rounded-full border border-[#EBC8CE] bg-[#FBF0F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#9B1C2E]">
                              Active Preset
                            </span>
                            <h2 className="mt-2.5 text-xl font-bold text-[#1E191A]">
                              Bengaluru Education Payment Gateway
                            </h2>
                            <p className="mt-1 max-w-2xl text-sm text-[#6E6366]">
                              Targeted outreach to K-12 schools, colleges, and private universities
                              across Bengaluru with automated fee-split value propositions.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveSection("institutions")}
                            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] px-4 text-xs font-semibold text-[#1E191A] hover:border-[#D8CDC0]"
                          >
                            View Institutions
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mt-5 grid gap-3 sm:grid-cols-4">
                          <div className="rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E6366]">
                              Total Leads
                            </p>
                            <p className="mt-1 text-2xl font-bold text-[#1E191A]">{leads.length}</p>
                          </div>
                          <div className="rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E6366]">
                              Direct Emails
                            </p>
                            <p className="mt-1 text-2xl font-bold text-[#047857]">{directCount}</p>
                          </div>
                          <div className="rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E6366]">
                              Emails Sent
                            </p>
                            <p className="mt-1 text-2xl font-bold text-[#9B1C2E]">{sentCount}</p>
                          </div>
                          <div className="rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E6366]">
                              Demos Booked
                            </p>
                            <p className="mt-1 text-2xl font-bold text-[#B45309]">{demosCount}</p>
                          </div>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#6E6366]">Segments:</span>
                          {SEGMENTS.map((seg) => (
                            <button
                              key={seg}
                              type="button"
                              onClick={() => {
                                setSegmentFilter(seg);
                                setActiveSection("institutions");
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E1D9] bg-[#FFFEFC] px-3 py-1 text-xs font-medium text-[#1E191A] transition hover:border-[#EBC8CE] hover:bg-[#FBF0F2] hover:text-[#9B1C2E]"
                            >
                              {seg}
                              <span className="rounded-full bg-[#F4F0E8] px-1.5 py-0.5 text-[10px] font-bold text-[#6E6366]">
                                {segmentCounts[seg]}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-6 shadow-card">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#1E191A]">
                          <TableProperties className="h-4 w-4 text-[#9B1C2E]" />
                          20-Column Leads_Pipeline Summary
                        </div>
                        <p className="mt-1.5 text-xs text-[#6E6366]">
                          Every discovered institution maps cleanly to Google Sheets columns A–T
                          with immutable <code className="font-mono">Lead_ID</code> tracking, fee
                          complexity hooks, psychology angles, and outreach status.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {[
                            "Lead_ID",
                            "Institution_Name",
                            "Segment",
                            "Bengaluru_Location",
                            "Website",
                            "Decision_Maker",
                            "Role_Title",
                            "Contact_Email",
                            "Email_Type",
                            "Contact_Phone",
                            "Fee_Complexity_Hook",
                            "Psychology_Angle",
                            "Email_Subject",
                            "Email_Draft_Body",
                            "Pipeline_Status",
                            "Priority",
                            "Next_Action_Date",
                            "Last_Updated",
                            "Demo_Notes",
                            "Source_URL",
                          ].map((col) => (
                            <span
                              key={col}
                              className="rounded-lg border border-[#E8E1D9] bg-[#FAF8F4] px-2 py-1 font-mono text-[11px] text-[#1E191A]"
                            >
                              {col}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. DISCOVER LEADS */}
              {activeSection === "discover" && (
                <div className="space-y-6">
                  <div className="rounded-3xl border border-[#EBC8CE] bg-gradient-to-br from-[#FBF0F2] via-[#FFFFFF] to-[#FAF8F4] p-6 shadow-card sm:p-8">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#9B1C2E] text-white shadow-sm">
                        <Radar className="h-6 w-6" />
                      </span>
                      <div>
                        <h2 className="text-xl font-bold text-[#1E191A]">
                          Live Zero-Token Website Scraper
                        </h2>
                        <p className="text-sm text-[#6E6366]">
                          Extract real decision-maker emails, phones &amp; fee-portal complexity
                          signals directly from Bengaluru institution websites.
                        </p>
                      </div>
                    </div>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setDiscoverOpen(true)}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#9B1C2E] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#7D1524]"
                      >
                        <Radar className="h-4 w-4" />
                        Open Live Scraper
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddLeadOpen(true)}
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#EBC8CE] bg-[#FBF0F2] px-5 text-sm font-semibold text-[#9B1C2E] hover:bg-[#F6DCE0]"
                      >
                        <Plus className="h-4 w-4" />
                        Add Manual Lead
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSection("institutions")}
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] px-5 text-sm font-semibold text-[#1E191A] hover:bg-[#FAF8F4]"
                      >
                        Browse Existing Pipeline ({leads.length})
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    {SEGMENTS.map((seg) => {
                      const plural =
                        seg === "Private University" ? "Private Universities" : `${seg}s`;
                      return (
                        <div
                          key={seg}
                          className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card"
                        >
                          <SegmentBadge segment={seg} />
                          <p className="mt-3 text-3xl font-bold text-[#1E191A]">
                            {segmentCounts[seg]}
                          </p>
                          <p className="mt-1 text-xs text-[#6E6366]">
                            Institutions currently tracked
                          </p>
                          <button
                            type="button"
                            onClick={() => setDiscoverOpen(true)}
                            className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#9B1C2E] hover:underline"
                          >
                            Scrape more {plural}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Discovered Leads Feed directly inside Discover tab */}
                  <div className="overflow-hidden rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] shadow-card">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E1D9] px-5 py-4">
                      <div>
                        <h3 className="text-sm font-bold text-[#1E191A]">
                          Discovered &amp; Tracked Leads ({leads.length})
                        </h3>
                        <p className="text-xs text-[#6E6366]">
                          Click any institution to edit fields, advance its stage, or send outreach.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveSection("institutions")}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#9B1C2E] hover:underline"
                      >
                        Full Table &amp; Kanban
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="divide-y divide-[#F0EAE2]">
                      {leads.length === 0 ? (
                        <div className="p-8 text-center text-sm text-[#6E6366]">
                          No leads yet. Click <strong>Open Live Scraper</strong> above to discover
                          real Bengaluru institutions.
                        </div>
                      ) : (
                        leads.map((lead) => (
                          <div
                            key={`disc-${lead.Lead_ID}`}
                            onClick={() => setSelectedLeadId(lead.Lead_ID)}
                            className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-[#FAF8F4]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded bg-[#F4F0E8] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#6E6366]">
                                  {lead.Lead_ID}
                                </span>
                                <span className="text-sm font-semibold text-[#1E191A]">
                                  {lead.Institution_Name}
                                </span>
                                <SegmentBadge segment={lead.Segment} />
                                <PriorityBadge priority={lead.Priority} />
                              </div>
                              <p className="mt-1 truncate text-xs text-[#6E6366]">
                                {lead.Bengaluru_Location} · {lead.Contact_Email || "No email yet"}
                                {lead.Contact_Phone ? ` · ${lead.Contact_Phone}` : ""}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <StatusPill status={lead.Pipeline_Status} />
                              <span className="hidden rounded-lg border border-[#EBC8CE] bg-[#FBF0F2] px-2.5 py-1 text-[11px] font-semibold text-[#9B1C2E] sm:inline-flex">
                                Open &amp; Edit
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 4. INSTITUTIONS (Full Pipeline Workspace) */}
              {activeSection === "institutions" && (
                <div className="space-y-4">
                  {/* Filters & View Toggle */}
                  <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-4 shadow-card">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="relative flex-1 max-w-md">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#92878A]" />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search institution, contact, email, area…"
                          className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] pl-9 pr-3 text-xs text-[#1E191A] placeholder:text-[#92878A] focus:border-[#9B1C2E] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#FBF0F2]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Filter by segment"
                          value={segmentFilter}
                          onChange={(e) => setSegmentFilter(e.target.value as Segment | "All")}
                          className="h-10 rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs font-medium text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none"
                        >
                          <option value="All">All Segments</option>
                          {SEGMENTS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Filter by status"
                          value={statusFilter}
                          onChange={(e) =>
                            setStatusFilter(e.target.value as PipelineStatus | "All")
                          }
                          className="h-10 rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs font-medium text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none"
                        >
                          <option value="All">All Statuses</option>
                          {PIPELINE_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Filter by priority"
                          value={priorityFilter}
                          onChange={(e) => setPriorityFilter(e.target.value as Priority | "All")}
                          className="h-10 rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs font-medium text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none"
                        >
                          <option value="All">All Priorities</option>
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Filter by email type"
                          value={emailTypeFilter}
                          onChange={(e) => setEmailTypeFilter(e.target.value as EmailType | "All")}
                          className="h-10 rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs font-medium text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none"
                        >
                          <option value="All">All Email Types</option>
                          {EMAIL_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>

                        <div className="inline-flex rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-0.5">
                          <button
                            type="button"
                            onClick={() => setViewMode("table")}
                            className={cn(
                              "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                              viewMode === "table"
                                ? "bg-[#FFFFFF] text-[#9B1C2E] shadow-sm"
                                : "text-[#6E6366] hover:text-[#1E191A]"
                            )}
                          >
                            <LayoutList className="h-3.5 w-3.5" />
                            Table
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode("kanban")}
                            className={cn(
                              "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition",
                              viewMode === "kanban"
                                ? "bg-[#FFFFFF] text-[#9B1C2E] shadow-sm"
                                : "text-[#6E6366] hover:text-[#1E191A]"
                            )}
                          >
                            <KanbanSquare className="h-3.5 w-3.5" />
                            Kanban
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setAddLeadOpen(true)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#9B1C2E] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#7D1524]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          New Lead
                        </button>
                      </div>
                    </div>

                    {/* Bulk Queue Bar */}
                    {(selectedIds.size > 0 || bulkSending) && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EBC8CE] bg-[#FBF0F2] px-4 py-2.5 text-xs">
                        <span className="font-semibold text-[#9B1C2E]">
                          {bulkSending && bulkProgress
                            ? `Sending queue: ${bulkProgress.done} / ${bulkProgress.total} processed…`
                            : `${draftReadySelected.length} Draft Ready lead(s) selected for bulk outreach`}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedIds(new Set())}
                            disabled={bulkSending}
                            className="rounded-lg border border-[#EBC8CE] bg-[#FFFFFF] px-3 py-1.5 font-semibold text-[#6E6366] hover:text-[#1E191A] disabled:opacity-50"
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            onClick={handleBulkSend}
                            disabled={bulkSending || draftReadySelected.length === 0}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#9B1C2E] px-3.5 py-1.5 font-semibold text-white hover:bg-[#7D1524] disabled:opacity-50"
                          >
                            {bulkSending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5" />
                            )}
                            {sendMode === "demo" ? "Simulate Bulk Send" : "Send Bulk Queue"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Table View */}
                  {viewMode === "table" && (
                    <>
                      {/* Mobile Card List (<768px) */}
                      <div className="space-y-3 md:hidden">
                        {filteredLeads.map((lead) => (
                          <div
                            key={lead.Lead_ID}
                            className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-4 shadow-card"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[11px] font-semibold text-[#92878A]">
                                    {lead.Lead_ID}
                                  </span>
                                  <SegmentBadge segment={lead.Segment} />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedLeadId(lead.Lead_ID)}
                                  className="mt-1.5 text-left text-sm font-bold text-[#1E191A] hover:text-[#9B1C2E]"
                                >
                                  {lead.Institution_Name}
                                </button>
                                <p className="text-xs text-[#6E6366]">{lead.Bengaluru_Location}</p>
                              </div>
                              <StatusPill status={lead.Pipeline_Status} />
                            </div>
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E1D9] pt-3">
                              <div className="flex items-center gap-2">
                                <PriorityBadge priority={lead.Priority} />
                                <EmailTypeBadge type={lead.Email_Type} />
                              </div>
                              <button
                                type="button"
                                onClick={() => setSelectedLeadId(lead.Lead_ID)}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#FBF0F2] px-3 text-xs font-semibold text-[#9B1C2E]"
                              >
                                Open Drawer
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                        {filteredLeads.length === 0 && (
                          <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-8 text-center text-sm text-[#6E6366]">
                            No institutions match the current filters.
                          </div>
                        )}
                      </div>

                      {/* Desktop Table (>=768px) */}
                      <div className="hidden overflow-hidden rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] shadow-card md:block">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-[#E8E1D9] bg-[#FAF8F4] text-[11px] font-semibold uppercase tracking-wider text-[#6E6366]">
                                <th className="w-10 px-4 py-3">
                                  <input
                                    type="checkbox"
                                    aria-label="Select all draft ready leads"
                                    checked={
                                      filteredLeads.some((l) => l.Pipeline_Status === "Draft Ready") &&
                                      filteredLeads
                                        .filter((l) => l.Pipeline_Status === "Draft Ready")
                                        .every((l) => selectedIds.has(l.Lead_ID))
                                    }
                                    onChange={() => toggleSelectAllDrafts(filteredLeads)}
                                    className="h-4 w-4 rounded border-[#D8CDC0] accent-[#9B1C2E]"
                                  />
                                </th>
                                <th className="px-3 py-3">Institution</th>
                                <th className="px-3 py-3">Decision Maker</th>
                                <th className="px-3 py-3">Status</th>
                                <th className="px-3 py-3">Priority</th>
                                <th className="px-3 py-3">Readiness</th>
                                <th className="px-3 py-3">Updated</th>
                                <th className="px-4 py-3 text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E8E1D9]">
                              {filteredLeads.map((lead) => {
                                const score = computeReadinessScore(lead);
                                return (
                                  <tr
                                    key={lead.Lead_ID}
                                    className="transition hover:bg-[#FAF8F4]"
                                  >
                                    <td className="px-4 py-3">
                                      <input
                                        type="checkbox"
                                        aria-label={`Select ${lead.Institution_Name}`}
                                        disabled={lead.Pipeline_Status !== "Draft Ready"}
                                        checked={selectedIds.has(lead.Lead_ID)}
                                        onChange={() => toggleSelect(lead.Lead_ID)}
                                        className="h-4 w-4 rounded border-[#D8CDC0] accent-[#9B1C2E] disabled:opacity-30"
                                      />
                                    </td>
                                    <td className="px-3 py-3">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedLeadId(lead.Lead_ID)}
                                        className="text-left font-semibold text-[#1E191A] hover:text-[#9B1C2E]"
                                      >
                                        {lead.Institution_Name}
                                      </button>
                                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                        <span className="font-mono text-[10px] text-[#92878A]">
                                          {lead.Lead_ID}
                                        </span>
                                        <SegmentBadge segment={lead.Segment} />
                                        <span className="text-[11px] text-[#6E6366]">
                                          {lead.Bengaluru_Location}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="px-3 py-3">
                                      <p className="font-medium text-[#1E191A]">
                                        {lead.Decision_Maker || "Administration Office"}
                                      </p>
                                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                        <span className="text-[11px] text-[#6E6366]">
                                          {lead.Contact_Email || "—"}
                                        </span>
                                        <EmailTypeBadge type={lead.Email_Type} />
                                      </div>
                                    </td>
                                    <td className="px-3 py-3">
                                      <select
                                        aria-label={`Change status for ${lead.Institution_Name}`}
                                        value={lead.Pipeline_Status}
                                        onChange={(e) =>
                                          handlePatchLead(
                                            lead.Lead_ID,
                                            { Pipeline_Status: e.target.value as PipelineStatus },
                                            `${lead.Institution_Name} → ${e.target.value}.`
                                          )
                                        }
                                        className="rounded-lg border border-[#E8E1D9] bg-[#FFFEFC] px-2 py-1 text-xs font-medium text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none"
                                      >
                                        {PIPELINE_STATUSES.map((st) => (
                                          <option key={st} value={st}>
                                            {st}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td className="px-3 py-3">
                                      <button
                                        type="button"
                                        onClick={() => cyclePriority(lead)}
                                        title="Click to cycle priority"
                                        className="transition hover:opacity-80"
                                      >
                                        <PriorityBadge priority={lead.Priority} />
                                      </button>
                                    </td>
                                    <td className="px-3 py-3">
                                      <span className="font-mono font-semibold text-[#9B1C2E]">
                                        {score}
                                      </span>
                                      <span className="text-[#92878A]">/100</span>
                                    </td>
                                    <td className="px-3 py-3 text-[#6E6366]">
                                      {formatShortDate(lead.Last_Updated)}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedLeadId(lead.Lead_ID)}
                                        className="rounded-lg border border-[#EBC8CE] bg-[#FBF0F2] px-3 py-1.5 font-semibold text-[#9B1C2E] transition hover:bg-[#F6DCE0]"
                                      >
                                        Open
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                              {filteredLeads.length === 0 && (
                                <tr>
                                  <td
                                    colSpan={8}
                                    className="px-4 py-12 text-center text-sm text-[#6E6366]"
                                  >
                                    No institutions match the current filters.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Kanban View (Drag & Drop) */}
                  {viewMode === "kanban" && (
                    <div className="flex gap-4 overflow-x-auto pb-4">
                      {KANBAN_COLUMNS.map((colStatus) => {
                        const colLeads = filteredLeads.filter(
                          (l) => l.Pipeline_Status === colStatus
                        );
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
                              "flex w-72 shrink-0 flex-col rounded-2xl border bg-[#FFFFFF] p-3 transition",
                              dragOverCol === colStatus
                                ? "border-[#9B1C2E] bg-[#FBF0F2]/60 ring-2 ring-[#EBC8CE]"
                                : "border-[#E8E1D9]"
                            )}
                          >
                            <div className="mb-3 flex items-center justify-between px-1">
                              <StatusPill status={colStatus} />
                              <span className="rounded-full bg-[#FAF8F4] px-2 py-0.5 text-[11px] font-bold text-[#6E6366]">
                                {colLeads.length}
                              </span>
                            </div>
                            <div className="flex-1 space-y-2.5 min-h-[140px]">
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
                                  className="cursor-pointer rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-3 shadow-sm transition hover:border-[#D8CDC0] hover:bg-[#FFFFFF]"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[10px] font-semibold text-[#92878A]">
                                      {lead.Lead_ID}
                                    </span>
                                    <PriorityBadge priority={lead.Priority} />
                                  </div>
                                  <p className="mt-1.5 text-xs font-bold text-[#1E191A]">
                                    {lead.Institution_Name}
                                  </p>
                                  <p className="mt-0.5 text-[11px] text-[#6E6366]">
                                    {lead.Decision_Maker || "Administration Office"}
                                  </p>
                                  <div className="mt-2 flex items-center justify-between gap-1">
                                    <SegmentBadge segment={lead.Segment} />
                                    <EmailTypeBadge type={lead.Email_Type} />
                                  </div>
                                </div>
                              ))}
                              {colLeads.length === 0 && (
                                <p className="rounded-xl border border-dashed border-[#E8E1D9] py-6 text-center text-[11px] text-[#92878A]">
                                  Drop lead here
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* 5. DECISION MAKERS */}
              {activeSection === "decision-makers" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-4 shadow-card">
                    <div className="relative flex-1 min-w-[220px] max-w-md">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#92878A]" />
                      <input
                        type="text"
                        value={decisionSearch}
                        onChange={(e) => setDecisionSearch(e.target.value)}
                        placeholder="Search name, role, email, phone, institution…"
                        className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] pl-9 pr-3 text-xs text-[#1E191A] placeholder:text-[#92878A] focus:border-[#9B1C2E] focus:bg-[#FFFFFF] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      {(["All", "Direct", "Official Dept"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setDecisionTypeFilter(t)}
                          className={cn(
                            "rounded-xl px-3 py-2 text-xs font-semibold transition",
                            decisionTypeFilter === t
                              ? "bg-[#9B1C2E] text-white"
                              : "border border-[#E8E1D9] bg-[#FAF8F4] text-[#6E6366] hover:text-[#1E191A]"
                          )}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {decisionMakersList.map((lead) => (
                      <div
                        key={lead.Lead_ID}
                        onClick={() => setSelectedLeadId(lead.Lead_ID)}
                        className="cursor-pointer rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card transition hover:border-[#EBC8CE] hover:shadow-elevated"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#1E191A]">
                              {lead.Decision_Maker || "Administration Office"}
                            </p>
                            <p className="truncate text-xs text-[#6E6366]">
                              {lead.Role_Title || "Decision Maker"}
                            </p>
                          </div>
                          <EmailTypeBadge type={lead.Email_Type} />
                        </div>

                        <p className="mt-2.5 text-xs font-semibold text-[#9B1C2E]">
                          {lead.Institution_Name}
                        </p>

                        <div className="mt-3 space-y-1.5 text-xs text-[#6E6366]">
                          <p className="flex items-center gap-2 break-all">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-[#92878A]" />
                            {lead.Contact_Email || "—"}
                          </p>
                          <p className="flex items-center gap-2">
                            <Phone className="h-3.5 w-3.5 shrink-0 text-[#92878A]" />
                            {lead.Contact_Phone || "—"}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[#E8E1D9] pt-3">
                          {lead.Source_URL ? (
                            <a
                              href={ensureHttps(lead.Source_URL)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9B1C2E] hover:underline"
                            >
                              Source URL
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-[11px] text-[#92878A]">No source URL</span>
                          )}
                          <StatusPill status={lead.Pipeline_Status} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 6. OUTREACH */}
              {activeSection === "outreach" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-4 shadow-card">
                    <div className="flex flex-wrap items-center gap-2">
                      {(["All", "Draft Ready", "Email Sent", "Replied"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setOutreachStatusFilter(st)}
                          className={cn(
                            "rounded-xl px-3 py-2 text-xs font-semibold transition",
                            outreachStatusFilter === st
                              ? "bg-[#9B1C2E] text-white"
                              : "border border-[#E8E1D9] bg-[#FAF8F4] text-[#6E6366] hover:text-[#1E191A]"
                          )}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSelectAllDrafts(outreachLeads)}
                        className="h-9 rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] px-3 text-xs font-semibold text-[#1E191A] hover:bg-[#F4F0E8]"
                      >
                        Select All Drafts
                      </button>
                      <button
                        type="button"
                        onClick={handleBulkSend}
                        disabled={bulkSending || draftReadySelected.length === 0}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#9B1C2E] px-3.5 text-xs font-semibold text-white hover:bg-[#7D1524] disabled:opacity-50"
                      >
                        {bulkSending ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        Bulk Send ({draftReadySelected.length})
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {outreachLeads.map((lead) => (
                      <div
                        key={lead.Lead_ID}
                        className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            {lead.Pipeline_Status === "Draft Ready" && (
                              <input
                                type="checkbox"
                                aria-label={`Select ${lead.Institution_Name} for bulk send`}
                                checked={selectedIds.has(lead.Lead_ID)}
                                onChange={() => toggleSelect(lead.Lead_ID)}
                                className="mt-1 h-4 w-4 rounded border-[#D8CDC0] accent-[#9B1C2E]"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-bold text-[#1E191A]">
                                  {lead.Institution_Name}
                                </h3>
                                <StatusPill status={lead.Pipeline_Status} />
                                {lead.Psychology_Angle && (
                                  <span className="rounded-full border border-[#EBC8CE] bg-[#FBF0F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#9B1C2E]">
                                    {lead.Psychology_Angle}
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs font-medium text-[#1E191A]">
                                Subject: {lead.Email_Subject || "—"}
                              </p>
                              <p className="mt-0.5 text-xs text-[#6E6366]">
                                To: {lead.Contact_Email || "—"} · {lead.Decision_Maker}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedLeadId(lead.Lead_ID)}
                              className="h-9 rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] px-3 text-xs font-semibold text-[#1E191A] hover:bg-[#F4F0E8]"
                            >
                              Open Editor
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleSendEmail(lead, lead.Email_Subject, lead.Email_Draft_Body)
                              }
                              disabled={!lead.Contact_Email}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#9B1C2E] px-3.5 text-xs font-semibold text-white hover:bg-[#7D1524] disabled:opacity-50"
                            >
                              <Send className="h-3.5 w-3.5" />
                              {sendMode === "demo" ? "Simulate" : "Send"}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {outreachLeads.length === 0 && (
                      <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-10 text-center text-sm text-[#6E6366]">
                        No outreach leads in this status right now.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 7. MEETINGS */}
              {activeSection === "meetings" && (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {meetingsLeads.map((lead) => (
                      <div
                        key={lead.Lead_ID}
                        className="flex flex-col justify-between rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <StatusPill status={lead.Pipeline_Status} />
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9B1C2E]">
                              <Calendar className="h-3.5 w-3.5" />
                              {lead.Next_Action_Date
                                ? formatShortDate(lead.Next_Action_Date)
                                : "TBD"}
                            </span>
                          </div>
                          <h3 className="mt-3 text-base font-bold text-[#1E191A]">
                            {lead.Institution_Name}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#6E6366]">
                            {lead.Decision_Maker} · {lead.Bengaluru_Location}
                          </p>
                          <div className="mt-3 rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-3 text-xs leading-relaxed text-[#6E6366]">
                            {lead.Demo_Notes || "No demo notes logged yet."}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedLeadId(lead.Lead_ID)}
                          className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#EBC8CE] bg-[#FBF0F2] text-xs font-semibold text-[#9B1C2E] transition hover:bg-[#F6DCE0]"
                        >
                          Open Drawer &amp; Reschedule
                        </button>
                      </div>
                    ))}
                  </div>
                  {meetingsLeads.length === 0 && (
                    <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-12 text-center shadow-card">
                      <Calendar className="mx-auto h-8 w-8 text-[#92878A]" />
                      <p className="mt-3 text-sm font-semibold text-[#1E191A]">
                        No demos or meetings scheduled yet
                      </p>
                      <p className="mt-1 text-xs text-[#6E6366]">
                        Open any lead drawer to schedule a demo date and move them into Meetings.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* 8. ANALYTICS */}
              {activeSection === "analytics" && (
                <div className="space-y-6">
                  <div className="inline-flex rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] p-1 shadow-card">
                    <button
                      type="button"
                      onClick={() => setAnalyticsSubTab("charts")}
                      className={cn(
                        "rounded-lg px-4 py-1.5 text-xs font-semibold transition",
                        analyticsSubTab === "charts"
                          ? "bg-[#9B1C2E] text-white"
                          : "text-[#6E6366] hover:text-[#1E191A]"
                      )}
                    >
                      Pipeline Analytics
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalyticsSubTab("architecture")}
                      className={cn(
                        "rounded-lg px-4 py-1.5 text-xs font-semibold transition",
                        analyticsSubTab === "architecture"
                          ? "bg-[#9B1C2E] text-white"
                          : "text-[#6E6366] hover:text-[#1E191A]"
                      )}
                    >
                      How It Works
                    </button>
                  </div>

                  {analyticsSubTab === "charts" ? (
                    <AnalyticsTab stats={stats} />
                  ) : (
                    <ArchitectureTab />
                  )}
                </div>
              )}

              {/* 9. SETTINGS (Inline Panel) */}
              {activeSection === "settings" && (
                <div className="max-w-3xl space-y-6">
                  <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-6 shadow-card">
                    <h2 className="text-base font-bold text-[#1E191A]">Email Sending Mode</h2>
                    <p className="mt-1 text-xs text-[#6E6366]">
                      Control whether outreach clicks simulate safely or dispatch live emails via
                      configured SMTP credentials.
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setSendMode("demo")}
                        className={cn(
                          "rounded-2xl border p-4 text-left transition",
                          sendMode === "demo"
                            ? "border-[#047857] bg-[#ECFDF5] ring-1 ring-[#047857]"
                            : "border-[#E8E1D9] bg-[#FFFEFC] hover:border-[#D8CDC0]"
                        )}
                      >
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#1E191A]">
                          <ShieldCheck className="h-4 w-4 text-[#047857]" />
                          Safe Demo / Compose
                        </div>
                        <p className="mt-1 text-xs text-[#6E6366]">
                          Simulates send with Gmail Compose &amp; <code>mailto:</code> links. Zero
                          risk during live client demos.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSendMode("live")}
                        className={cn(
                          "rounded-2xl border p-4 text-left transition",
                          sendMode === "live"
                            ? "border-[#9B1C2E] bg-[#FBF0F2] ring-1 ring-[#9B1C2E]"
                            : "border-[#E8E1D9] bg-[#FFFEFC] hover:border-[#D8CDC0]"
                        )}
                      >
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#1E191A]">
                          <Mail className="h-4 w-4 text-[#9B1C2E]" />
                          Live Send (SMTP)
                        </div>
                        <p className="mt-1 text-xs text-[#6E6366]">
                          Dispatches real emails and updates <code>Pipeline_Status</code> →{" "}
                          <code>Email Sent</code> in Sheets.
                        </p>
                      </button>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] px-4 py-3 text-xs">
                      <span className="font-medium text-[#1E191A]">
                        Configured Sender: <strong>itsdeepakraghu@gmail.com</strong> (
                        <code>SMTP</code>)
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 font-semibold ring-1 ring-inset",
                          stats?.emailConfigured
                            ? "bg-[#ECFDF5] text-[#047857] ring-[#A7F3D0]"
                            : "bg-[#FFFBEB] text-[#B45309] ring-[#FDE68A]"
                        )}
                      >
                        {stats?.emailConfigured ? "SMTP Ready" : "Add SMTP_PASS"}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-6 shadow-card">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-bold text-[#1E191A]">
                          Bulk Queue Rate-Limit Spacing
                        </h2>
                        <p className="mt-0.5 text-xs text-[#6E6366]">
                          Sequential delay between bulk emails to protect sender reputation.
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#9B1C2E]">
                        {(rateLimitMs / 1000).toFixed(1)}s / email
                      </span>
                    </div>
                    <input
                      type="range"
                      min={500}
                      max={5000}
                      step={500}
                      value={rateLimitMs}
                      onChange={(e) => setRateLimitMs(Number(e.target.value))}
                      className="mt-4 w-full accent-[#9B1C2E]"
                    />
                  </div>

                  <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-6 shadow-card">
                    <h2 className="text-base font-bold text-[#1E191A]">Integrations Status</h2>
                    <div className="mt-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] px-4 py-3">
                        <span className="inline-flex items-center gap-2 font-semibold text-[#1E191A]">
                          <TableProperties className="h-4 w-4 text-[#6E6366]" />
                          Google Sheets API v4 (<code>Leads_Pipeline</code>)
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 font-semibold ring-1 ring-inset",
                            stats?.mode === "google_sheets"
                              ? "bg-[#ECFDF5] text-[#047857] ring-[#A7F3D0]"
                              : "bg-[#FFFBEB] text-[#B45309] ring-[#FDE68A]"
                          )}
                        >
                          {stats?.mode === "google_sheets" ? "Connected Live" : "Demo Fallback"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSection("analytics");
                            setAnalyticsSubTab("architecture");
                          }}
                          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#EBC8CE] bg-[#FBF0F2] px-4 text-xs font-semibold text-[#9B1C2E] hover:bg-[#F6DCE0]"
                        >
                          Preview How It Works Architecture
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSettingsOpen(true)}
                          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#1E191A] hover:bg-[#FAF8F4]"
                        >
                          Open Quick Modal
                        </button>
                      </div>
                    </div>
                  </div>

                  <GoogleSheetsCard
                    leads={leads}
                    onSynced={async () => {
                      await fetchData(true);
                    }}
                  />
                </div>
              )}
            </>
          )}
        </main>

        {/* Mobile Fixed Bottom Navigation Bar */}
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[#E8E1D9] bg-[#FFFEFC]/95 px-2 py-1.5 backdrop-blur md:hidden"
        >
          {[
            { id: "overview" as const, label: "Overview", icon: LayoutGrid },
            { id: "discover" as const, label: "Discover", icon: Compass },
            { id: "outreach" as const, label: "Outreach", icon: Mail },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={cn(
                  "flex min-h-[48px] min-w-[68px] flex-col items-center justify-center gap-1 rounded-xl px-3 text-[11px] font-semibold transition",
                  isActive ? "bg-[#FBF0F2] text-[#9B1C2E]" : "text-[#6E6366]"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex min-h-[48px] min-w-[68px] flex-col items-center justify-center gap-1 rounded-xl px-3 text-[11px] font-semibold text-[#6E6366]"
          >
            <MoreHorizontal className="h-4 w-4" />
            More
          </button>
        </nav>
      </div>

      {/* Modals & Drawers */}
      <LeadDrawer
        lead={selectedLead}
        sendMode={sendMode}
        onClose={() => setSelectedLeadId(null)}
        onPatchLead={handlePatchLead}
        onSendEmail={handleSendEmail}
      />

      <DiscoverModal
        open={discoverOpen}
        sheetsMode={stats?.mode === "google_sheets" ? "google_sheets" : "demo"}
        onClose={() => setDiscoverOpen(false)}
        onDiscovered={(_addedLeads, message) => {
          pushToast("success", message);
          fetchData(false);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        sendMode={sendMode}
        rateLimitMs={rateLimitMs}
        stats={stats}
        onClose={() => setSettingsOpen(false)}
        onChangeSendMode={setSendMode}
        onChangeRateLimitMs={setRateLimitMs}
      />

      <AddLeadModal
        open={addLeadOpen}
        sheetsMode={stats?.mode === "google_sheets" ? "google_sheets" : "demo"}
        onClose={() => setAddLeadOpen(false)}
        onCreated={(lead, mode, error) => {
          setLeads((prev) => [lead, ...prev]);
          refreshStatsOnly();
          pushToast(
            error ? "info" : "success",
            error
              ? `Created ${lead.Lead_ID} locally (${error})`
              : `Created ${lead.Lead_ID} (${lead.Institution_Name}) → ${
                  mode === "google_sheets" ? "Google Sheets" : "Demo Store"
                }.`
          );
          setSelectedLeadId(lead.Lead_ID);
        }}
      />

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 right-4 z-[70] flex max-w-sm flex-col gap-2 md:bottom-5">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-elevated",
                toast.tone === "success"
                  ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                  : toast.tone === "error"
                  ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                  : "border-[#EBC8CE] bg-[#FBF0F2] text-[#9B1C2E]"
              )}
            >
              {toast.tone === "error" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
