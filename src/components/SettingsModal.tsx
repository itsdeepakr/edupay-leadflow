"use client";

import { Mail, ShieldCheck, TableProperties, X } from "lucide-react";
import type { StatsApiResponse } from "@/types/lead";

interface SettingsModalProps {
  open: boolean;
  sendMode: "demo" | "live";
  rateLimitMs: number;
  stats: StatsApiResponse | null;
  onClose: () => void;
  onChangeSendMode: (mode: "demo" | "live") => void;
  onChangeRateLimitMs: (ms: number) => void;
}

export function SettingsModal({
  open,
  sendMode,
  rateLimitMs,
  stats,
  onClose,
  onChangeSendMode,
  onChangeRateLimitMs,
}: SettingsModalProps) {
  if (!open) return null;

  const liveEmailAvailable = Boolean(stats?.emailConfigured);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label="Workspace settings"
        className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Outreach & Integration Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {/* Email Mode Toggle */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Email Sending Mode
            </p>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onChangeSendMode("demo")}
                className={`rounded-xl border p-3.5 text-left transition ${
                  sendMode === "demo"
                    ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Safe Demo / Compose
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Simulates send & provides Gmail Compose / <code>mailto:</code> links. Zero risk
                  of spamming principals during live demos.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onChangeSendMode("live")}
                className={`rounded-xl border p-3.5 text-left transition ${
                  sendMode === "live"
                    ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Mail className="h-4 w-4 text-indigo-600" />
                  Live Send (SMTP / Gmail)
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Sends via configured server env vars and updates <code>Pipeline_Status</code> →{" "}
                  <code>Email Sent</code> in Sheets.
                </p>
              </button>
            </div>
            {sendMode === "live" && !liveEmailAvailable && (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                SMTP is pre-configured for <strong>itsdeepakraghu@gmail.com</strong> (
                <code>smtp.gmail.com:587</code>). Add your 16-char{" "}
                <strong>Gmail App Password</strong> to <code>SMTP_PASS</code> in{" "}
                <code>.env.local</code> (or Vercel Env Vars) to activate live sending.
              </p>
            )}
          </div>

          {/* Bulk Queue Rate-Limit Spacing */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Bulk Queue Rate-Limit Spacing
              </label>
              <span className="font-mono text-xs font-semibold text-indigo-600">
                {(rateLimitMs / 1000).toFixed(1)}s / email
              </span>
            </div>
            <input
              type="range"
              min={500}
              max={5000}
              step={500}
              value={rateLimitMs}
              onChange={(e) => onChangeRateLimitMs(Number(e.target.value))}
              className="mt-2 w-full accent-indigo-600"
            />
          </div>

          {/* Connection Status */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <TableProperties className="h-4 w-4 text-slate-500" />
                Google Sheets API v4
              </span>
              <span
                className={
                  stats?.mode === "google_sheets"
                    ? "rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800"
                    : "rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800"
                }
              >
                {stats?.mode === "google_sheets" ? "Connected Live" : "Demo Fallback"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <Mail className="h-4 w-4 text-slate-500" />
                Email Dispatch Provider
              </span>
              <span
                className={
                  liveEmailAvailable
                    ? "rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800"
                    : "rounded-full bg-slate-200 px-2 py-0.5 font-semibold text-slate-700"
                }
              >
                {liveEmailAvailable ? stats?.emailProvider.toUpperCase() : "Not Configured"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
