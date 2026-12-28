"use client";

import {
  ArrowRight,
  BrainCircuit,
  Database,
  Lock,
  SearchCheck,
  Send,
  ShieldCheck,
  TableProperties,
  Timer,
} from "lucide-react";

const STEPS = [
  {
    num: "01",
    title: "AI Lead Discovery & Verification",
    subtitle: "Public Web + Official Directories",
    icon: SearchCheck,
    color: "bg-sky-50 text-sky-700 border-sky-200",
    points: [
      "Identifies Bengaluru K-12 schools, colleges & private universities",
      "Captures public website, phone, verified email & exact Source_URL",
      "Tags every contact honestly as Direct vs. Official Dept",
    ],
  },
  {
    num: "02",
    title: "Psychological Copywriting Engine",
    subtitle: "Fee-Complexity Grounded Hooks",
    icon: BrainCircuit,
    color: "bg-violet-50 text-violet-700 border-violet-200",
    points: [
      "Maps multi-head fees (tuition, hostel, transport, exam, NRI)",
      "Pairs each institution with a sharp Psychology Angle",
      "Produces tailored subject + draft body with zero fluff",
    ],
  },
  {
    num: "03",
    title: "Google Sheets Live Lead Base",
    subtitle: "Single Source of Truth (Tab: Leads_Pipeline)",
    icon: TableProperties,
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    points: [
      "Exact 20-column schema (A–T) editable by sales & leadership",
      "Zero DB maintenance — share with Service Account as Editor",
      "Audit trail via Last_Updated, Next_Action_Date & Demo_Notes",
    ],
  },
  {
    num: "04",
    title: "EduPay LeadFlow Web App Actions",
    subtitle: "Command Center & Outreach Execution",
    icon: Send,
    color: "bg-indigo-50 text-indigo-700 border-indigo-200",
    points: [
      "Table + drag-and-drop Kanban sync directly back to Sheet rows",
      "Slide-over editor, Mark Replied & Schedule Demo date picker",
      "Rate-limited bulk queue with Safe Demo / Live Send toggle",
    ],
  },
];

export function ArchitectureTab() {
  return (
    <div className="space-y-6">
      {/* Intro Banner */}
      <div className="rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-sky-50 p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
          Client Demo Architecture Overview
        </p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">
          End-to-End Automated Sales Pipeline (Zero-Maintenance Google Sheets CRM)
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          EduPay LeadFlow turns an ordinary Google Sheet into an executive B2B outreach command
          center for pitching split-settlement payment gateways across Bengaluru&apos;s education
          ecosystem — with full transparency, human-in-the-loop safety, and instant rollback.
        </p>
      </div>

      {/* 4-Step Flow Diagram */}
      <div className="grid gap-4 lg:grid-cols-4">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <div key={step.num} className="relative flex flex-col">
              <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${step.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-400">
                    STEP {step.num}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900">{step.title}</h3>
                <p className="text-xs font-medium text-indigo-600">{step.subtitle}</p>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
                  {step.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {idx < STEPS.length - 1 && (
                <div className="hidden lg:absolute lg:-right-3 lg:top-1/2 lg:z-10 lg:flex lg:-translate-y-1/2 lg:items-center lg:justify-center lg:rounded-full lg:border lg:border-slate-200 lg:bg-white lg:p-1 lg:text-indigo-600 lg:shadow-sm">
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Integration & Controls Grid */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Database className="h-4 w-4 text-emerald-600" />
            Google Sheets API v4 Sync
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Next.js Route Handlers (<code>/api/leads</code>, <code>/api/leads/[id]</code>,{" "}
            <code>/api/send-email</code>, <code>/api/stats</code>) read and write exact ranges{" "}
            <code>Leads_Pipeline!A2:T1000</code> using a server-side JWT Service Account. Row
            updates match by immutable <code>Lead_ID</code> and auto-stamp{" "}
            <code>Last_Updated</code>.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            Safe Demo & Security Controls
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            All private keys (<code>GOOGLE_PRIVATE_KEY</code>, SMTP, Gmail OAuth) stay strictly
            on the server in <code>.env.local</code> — never exposed to the browser bundle. Safe
            Demo Mode prevents accidental emails to real principals during live client demos.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Timer className="h-4 w-4 text-amber-600" />
            Rate-Limit & Quota Protection
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Bulk outreach sends execute sequentially with configurable spacing (1.5s–5s per
            email) to protect sender reputation and respect Gmail/SMTP daily quotas. API 429
            errors trigger clear fallback alerts instead of silent failures.
          </p>
        </div>
      </div>

      {/* 20-Column Schema Reference */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Lock className="h-4 w-4 text-slate-500" />
          Exact 20-Column Schema (`Leads_Pipeline` A–T)
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[
            "A: Lead_ID",
            "B: Institution_Name",
            "C: Segment",
            "D: Bengaluru_Location",
            "E: Website",
            "F: Decision_Maker",
            "G: Role_Title",
            "H: Contact_Email",
            "I: Email_Type",
            "J: Contact_Phone",
            "K: Fee_Complexity_Hook",
            "L: Psychology_Angle",
            "M: Email_Subject",
            "N: Email_Draft_Body",
            "O: Pipeline_Status",
            "P: Priority",
            "Q: Next_Action_Date",
            "R: Last_Updated",
            "S: Demo_Notes",
            "T: Source_URL",
          ].map((col) => (
            <span
              key={col}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700"
            >
              {col}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
