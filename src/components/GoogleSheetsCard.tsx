"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import {
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  TableProperties,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { SHEET_COLUMNS, type Lead } from "@/types/lead";

interface GoogleSheetsCardProps {
  leads: Lead[];
  onSynced: () => Promise<void>;
}

export function GoogleSheetsCard({ leads, onSynced }: GoogleSheetsCardProps) {
  const [spreadsheetId, setSpreadsheetId] = useState("");
  const [tabName, setTabName] = useState("Leads_Pipeline");
  const [serviceEmail, setServiceEmail] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [hasExistingKey, setHasExistingKey] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [seedIfEmpty, setSeedIfEmpty] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    fetch("/api/sheets/config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          d: {
            configured?: boolean;
            spreadsheetId?: string;
            tabName?: string;
            serviceEmail?: string;
            hasPrivateKey?: boolean;
          } | null
        ) => {
          if (!d) return;
          setConfigured(Boolean(d.configured));
          setSpreadsheetId(d.spreadsheetId || "");
          setTabName(d.tabName || "Leads_Pipeline");
          setServiceEmail(d.serviceEmail || "");
          setHasExistingKey(Boolean(d.hasPrivateKey));
        }
      )
      .catch(() => {});
  }, []);

  const handleJsonUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "")) as {
          client_email?: string;
          private_key?: string;
        };
        if (parsed.client_email) setServiceEmail(parsed.client_email);
        if (parsed.private_key) setPrivateKey(parsed.private_key);
        setResult({
          ok: true,
          message: `Loaded Service Account JSON (${parsed.client_email || "key ready"}). Remember to share your Google Sheet with this email as Editor.`,
        });
      } catch {
        setResult({ ok: false, message: "Invalid JSON file. Upload a Google Cloud Service Account key JSON." });
      }
    };
    reader.readAsText(file);
  };

  const handleSaveAndSync = async () => {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/sheets/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spreadsheetId,
          tabName,
          serviceEmail,
          privateKey: privateKey.trim() || undefined,
          seedIfEmpty,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        savedToDisk?: boolean;
        config?: { spreadsheetId: string; tabName: string; serviceEmail: string; hasPrivateKey: boolean };
        test?: { ok: boolean; message: string };
      };
      if (!res.ok) throw new Error(data.error || "Failed to save Google Sheets configuration.");
      if (data.config) {
        setSpreadsheetId(data.config.spreadsheetId);
        setTabName(data.config.tabName);
        setServiceEmail(data.config.serviceEmail);
        setHasExistingKey(data.config.hasPrivateKey);
        setConfigured(Boolean(data.test?.ok));
      }
      if (data.test) {
        setResult({
          ok: data.test.ok,
          message: data.savedToDisk
            ? data.test.message
            : `${data.test.message} (Note: read-only host — also add these vars in Vercel Project Settings.)`,
        });
      }
      setPrivateKey("");
      if (data.test?.ok) await onSynced();
    } catch (err) {
      setResult({ ok: false, message: err instanceof Error ? err.message : "Sync failed." });
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = [
      SHEET_COLUMNS.join(","),
      ...leads.map((l) => SHEET_COLUMNS.map((c) => esc(l[c])).join(",")),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Leads_Pipeline_export.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-6 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#1E191A]">
            <TableProperties className="h-5 w-5 text-[#9B1C2E]" />
            Connect Live Google Sheet (<code>{tabName}</code>)
          </h2>
          <p className="mt-0.5 text-xs text-[#6E6366]">
            Paste your Google Sheet URL/ID and upload your Service Account JSON key. Missing values
            keep the app in Demo Fallback Mode.
          </p>
        </div>
        <span
          className={
            configured
              ? "rounded-full bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#047857] ring-1 ring-[#A7F3D0]"
              : "rounded-full bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#B45309] ring-1 ring-[#FDE68A]"
          }
        >
          {configured ? "Connected Live" : "Not Connected (Demo)"}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-[#6E6366]">
            Google Sheet URL or Spreadsheet ID
          </label>
          <input
            type="text"
            value={spreadsheetId}
            onChange={(e) => setSpreadsheetId(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/1AbC.../edit  or  1AbC..."
            className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#6E6366]">Tab Name</label>
          <input
            type="text"
            value={tabName}
            onChange={(e) => setTabName(e.target.value)}
            placeholder="Leads_Pipeline"
            className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#6E6366]">
            Service Account Email
          </label>
          <input
            type="text"
            value={serviceEmail}
            onChange={(e) => setServiceEmail(e.target.value)}
            placeholder="name@project.iam.gserviceaccount.com"
            className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
          />
        </div>
        <div className="sm:col-span-2">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#6E6366]">
              Private Key {hasExistingKey && <span className="text-[#047857]">(already saved — leave blank to keep)</span>}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#EBC8CE] bg-[#FBF0F2] px-2.5 py-1 text-[11px] font-semibold text-[#9B1C2E] hover:bg-[#F6DCE0]">
              <Upload className="h-3.5 w-3.5" />
              Upload Service Account JSON
              <input type="file" accept=".json,application/json" onChange={handleJsonUpload} className="hidden" />
            </label>
          </div>
          <textarea
            rows={2}
            value={privateKey}
            onChange={(e) => setPrivateKey(e.target.value)}
            placeholder="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
            className="w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 py-2 font-mono text-[11px] text-[#1E191A]"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-[#6E6366]">
        <input
          type="checkbox"
          checked={seedIfEmpty}
          onChange={(e) => setSeedIfEmpty(e.target.checked)}
          className="h-4 w-4 rounded accent-[#9B1C2E]"
        />
        Auto-create 20-column header row &amp; push current {leads.length} leads if the Sheet tab is empty
      </label>

      {result && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            result.ok
              ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
              : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
          }`}
        >
          {result.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{result.message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E8E1D9] bg-[#FAF8F4] px-3.5 text-xs font-semibold text-[#1E191A] hover:bg-[#F4F0E8]"
        >
          <Download className="h-4 w-4" />
          Export 20-Col CSV
        </button>

        <button
          type="button"
          onClick={handleSaveAndSync}
          disabled={busy || !spreadsheetId.trim() || !serviceEmail.trim()}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#9B1C2E] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#7D1524] disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Save, Test &amp; Sync Sheet
        </button>
      </div>
    </div>
  );
}
