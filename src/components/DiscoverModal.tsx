"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Radar,
  TriangleAlert,
  X,
} from "lucide-react";
import { SEGMENTS, type Lead, type Segment } from "@/types/lead";

interface TraceLog {
  url: string;
  institution: string;
  status: "scraped" | "partial" | "unreachable";
  emailsFound: number;
  sourceUrl: string;
  signals: string[];
}

interface DiscoverModalProps {
  open: boolean;
  sheetsMode: "google_sheets" | "demo";
  onClose: () => void;
  onDiscovered: (addedLeads: Lead[], message: string) => void;
}

export function DiscoverModal({
  open,
  sheetsMode,
  onClose,
  onDiscovered,
}: DiscoverModalProps) {
  const [segment, setSegment] = useState<Segment | "All">("All");
  const [limit, setLimit] = useState(3);
  const [customUrlsText, setCustomUrlsText] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<TraceLog[]>([]);
  const [summary, setSummary] = useState<string | null>(null);

  if (!open) return null;

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    setLogs([]);
    setSummary(null);

    const urls = customUrlsText
      .split(/\n|,/)
      .map((u) => u.trim())
      .filter((u) => u.length > 4);

    try {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segment,
          limit,
          urls: urls.length > 0 ? urls : undefined,
        }),
      });
      const data = (await res.json()) as {
        addedCount?: number;
        skippedDuplicates?: number;
        leads?: Lead[];
        logs?: TraceLog[];
        mode?: "google_sheets" | "demo";
        sheetWarning?: string;
        error?: string;
      };

      if (!res.ok) throw new Error(data.error || "Discovery scrape failed.");

      setLogs(data.logs || []);
      const msg = `Added ${data.addedCount || 0} new lead(s) (${
        data.skippedDuplicates || 0
      } duplicate skipped) → ${
        data.mode === "google_sheets" ? "Google Sheets" : "Demo Store"
      }.`;
      setSummary(data.sheetWarning ? `${msg} Note: ${data.sheetWarning}` : msg);
      onDiscovered(data.leads || [], msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scrape failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#1E191A]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label="Live Website Scraper and Lead Discovery"
        className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E8E1D9] bg-[#FFFEFC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF0F2] text-[#9B1C2E] ring-1 ring-inset ring-[#EBC8CE]">
              <Radar className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#1E191A]">
                Live Website Scraper & Lead Discovery
              </h2>
              <p className="text-xs text-[#6E6366]">
                Zero-token crawler extracting real emails, phones & fee-portal signals →{" "}
                {sheetsMode === "google_sheets" ? "Google Sheets" : "Demo Store"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close discover modal"
            className="rounded-lg p-1.5 text-[#92878A] transition hover:bg-[#FAF8F4] hover:text-[#1E191A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E191A]">
                Target Bengaluru Segment
              </label>
              <select
                value={segment}
                onChange={(e) => setSegment(e.target.value as Segment | "All")}
                className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs font-medium text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none focus:ring-2 focus:ring-[#FBF0F2]"
              >
                <option value="All">All Segments (Schools, Colleges, Universities)</option>
                {SEGMENTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E191A]">
                Institutions per Run ({limit})
              </label>
              <input
                type="range"
                min={1}
                max={6}
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="mt-2.5 w-full accent-[#9B1C2E]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#1E191A]">
              Custom Website URLs to Scrape Live{" "}
              <span className="font-normal text-[#92878A]">(optional, one per line)</span>
            </label>
            <textarea
              rows={3}
              value={customUrlsText}
              onChange={(e) => setCustomUrlsText(e.target.value)}
              placeholder={"https://www.tisb.org\nhttps://www.dsce.edu.in"}
              className="w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 py-2 font-mono text-xs text-[#1E191A] placeholder:text-[#92878A] focus:border-[#9B1C2E] focus:outline-none focus:ring-2 focus:ring-[#FBF0F2]"
            />
            <p className="mt-1 text-[11px] text-[#6E6366]">
              Leave blank to auto-crawl fresh Bengaluru schools, colleges, and universities not yet
              in your pipeline.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          {summary && (
            <div className="flex items-start gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#047857]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
              <span>{summary}</span>
            </div>
          )}

          {logs.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6366]">
                Live Scrape Trace Log
              </p>
              <div className="space-y-2">
                {logs.map((log) => (
                  <div
                    key={log.url}
                    className="rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E191A]">
                        <Globe className="h-3.5 w-3.5 text-[#9B1C2E]" />
                        {log.institution}
                      </span>
                      <span
                        className={
                          log.status === "scraped"
                            ? "rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#047857] ring-1 ring-inset ring-[#A7F3D0]"
                            : log.status === "partial"
                            ? "rounded-full bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-semibold text-[#B45309] ring-1 ring-inset ring-[#FDE68A]"
                            : "rounded-full bg-[#F4F0E8] px-2 py-0.5 text-[10px] font-semibold text-[#6E6366] ring-1 ring-inset ring-[#E8E1D9]"
                        }
                      >
                        {log.status === "scraped"
                          ? `Scraped (${log.emailsFound} email)`
                          : log.status === "partial"
                          ? "Partial (fallback email)"
                          : "Unreachable (fallback)"}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#6E6366]">
                      <a
                        href={log.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#9B1C2E] hover:underline"
                      >
                        {log.sourceUrl}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    {log.signals.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {log.signals.map((sig) => (
                          <span
                            key={sig}
                            className="rounded bg-[#FFFFFF] px-1.5 py-0.5 text-[10px] font-medium text-[#1E191A] ring-1 ring-[#E8E1D9]"
                          >
                            {sig}
                          </span>
                        ))}
                      </div>
                    )}
                    {log.status === "unreachable" && (
                      <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#B45309]">
                        <TriangleAlert className="h-3 w-3" />
                        Site blocked automated fetch or timed out — added for manual review.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E8E1D9] bg-[#FAF8F4] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#1E191A] transition hover:bg-[#FAF8F4]"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#9B1C2E] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#7D1524] disabled:opacity-60"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Scraping Live Websites…
              </>
            ) : (
              <>
                <Radar className="h-4 w-4" />
                Run Live Scrape
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
