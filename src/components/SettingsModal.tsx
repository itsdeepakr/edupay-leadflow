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
        className="fixed inset-0 bg-[#1E191A]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label="Workspace settings"
        className="relative z-10 w-full max-w-lg rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E8E1D9] bg-[#FFFEFC] px-6 py-4 rounded-t-2xl">
          <h2 className="text-base font-bold text-[#1E191A]">
            Outreach & Integration Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-[#92878A] transition hover:bg-[#FAF8F4] hover:text-[#1E191A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {/* Email Mode Toggle */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6366]">
              Email Sending Mode
            </p>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onChangeSendMode("demo")}
                className={`rounded-xl border p-3.5 text-left transition ${
                  sendMode === "demo"
                    ? "border-[#047857] bg-[#ECFDF5] ring-1 ring-[#047857]"
                    : "border-[#E8E1D9] bg-[#FFFEFC] hover:border-[#D8CDC0]"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1E191A]">
                  <ShieldCheck className="h-4 w-4 text-[#047857]" />
                  Safe Demo / Compose
                </div>
                <p className="mt-1 text-xs text-[#6E6366]">
                  Simulates send & provides Gmail Compose / <code>mailto:</code> links. Zero risk
                  of spamming principals during live demos.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onChangeSendMode("live")}
                className={`rounded-xl border p-3.5 text-left transition ${
                  sendMode === "live"
                    ? "border-[#9B1C2E] bg-[#FBF0F2] ring-1 ring-[#9B1C2E]"
                    : "border-[#E8E1D9] bg-[#FFFEFC] hover:border-[#D8CDC0]"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1E191A]">
                  <Mail className="h-4 w-4 text-[#9B1C2E]" />
                  Live Send (SMTP / Gmail)
                </div>
                <p className="mt-1 text-xs text-[#6E6366]">
                  Sends via configured server env vars and updates <code>Pipeline_Status</code> →{" "}
                  <code>Email Sent</code> in Sheets.
                </p>
              </button>
            </div>
            {sendMode === "live" && !liveEmailAvailable && (
              <p className="mt-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#B45309]">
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
              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6366]">
                Bulk Queue Rate-Limit Spacing
              </label>
              <span className="font-mono text-xs font-semibold text-[#9B1C2E]">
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
              className="mt-2 w-full accent-[#9B1C2E]"
            />
          </div>

          {/* Connection Status */}
          <div className="space-y-2 rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1E191A]">
                <TableProperties className="h-4 w-4 text-[#6E6366]" />
                Google Sheets API v4
              </span>
              <span
                className={
                  stats?.mode === "google_sheets"
                    ? "rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#047857] ring-1 ring-inset ring-[#A7F3D0]"
                    : "rounded-full bg-[#FFFBEB] px-2.5 py-0.5 font-semibold text-[#B45309] ring-1 ring-inset ring-[#FDE68A]"
                }
              >
                {stats?.mode === "google_sheets" ? "Connected Live" : "Demo Fallback"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#1E191A]">
                <Mail className="h-4 w-4 text-[#6E6366]" />
                Email Dispatch Provider
              </span>
              <span
                className={
                  liveEmailAvailable
                    ? "rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-semibold text-[#047857] ring-1 ring-inset ring-[#A7F3D0]"
                    : "rounded-full bg-[#F4F0E8] px-2.5 py-0.5 font-semibold text-[#6E6366] ring-1 ring-inset ring-[#E8E1D9]"
                }
              >
                {liveEmailAvailable ? stats?.emailProvider.toUpperCase() : "Not Configured"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end rounded-b-2xl border-t border-[#E8E1D9] bg-[#FAF8F4] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#9B1C2E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#7D1524]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
