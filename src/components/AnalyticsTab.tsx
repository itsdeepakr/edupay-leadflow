"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StatsApiResponse } from "@/types/lead";

const STATUS_COLORS: Record<string, string> = {
  "New Lead": "#94a3b8",
  "Draft Ready": "#6366f1",
  "Email Sent": "#0ea5e9",
  Replied: "#f59e0b",
  "Demo Scheduled": "#8b5cf6",
  Negotiation: "#f97316",
  Won: "#10b981",
  Lost: "#f43f5e",
};

export function AnalyticsTab({ stats }: { stats: StatsApiResponse | null }) {
  if (!stats) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading pipeline analytics…
      </div>
    );
  }

  const replyRate =
    stats.emailsSent > 0 ? Math.round((stats.repliedCount / stats.emailsSent) * 100) : 0;
  const demoConversion =
    stats.totalLeads > 0 ? Math.round((stats.demosScheduled / stats.totalLeads) * 100) : 0;
  const directRatio =
    stats.totalLeads > 0 ? Math.round((stats.directEmails / stats.totalLeads) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Summary Ratio Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Outreach Reply Rate
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{replyRate}%</p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.repliedCount} replied or progressed out of {stats.emailsSent} sent
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Lead → Demo Conversion
          </p>
          <p className="mt-2 text-3xl font-bold text-indigo-600">{demoConversion}%</p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.demosScheduled} demos scheduled / active negotiations / won
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Direct Decision-Maker Reach
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">{directRatio}%</p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.directEmails} Direct vs. {stats.deptEmails} Official Dept emails
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Segment Bar Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">Leads by Segment</h3>
            <p className="text-xs text-slate-500">
              Total institutions vs. High-priority targets across Bengaluru
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.bySegment}
                margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="segment"
                  tick={{ fill: "#475569", fontSize: 12 }}
                  axisLine={{ stroke: "#e2e8f0" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "#e2e8f0",
                    boxShadow: "0 10px 25px -8px rgba(15,23,42,0.12)",
                  }}
                />
                <Bar dataKey="count" name="Total Leads" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                <Bar
                  dataKey="highPriority"
                  name="High Priority"
                  fill="#0ea5e9"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pipeline Status Funnel Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              Pipeline Conversion Stages
            </h3>
            <p className="text-xs text-slate-500">
              Live count per `Pipeline_Status` column from Leads_Pipeline
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.byStatus}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="status"
                  width={108}
                  tick={{ fill: "#334155", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "#e2e8f0",
                    boxShadow: "0 10px 25px -8px rgba(15,23,42,0.12)",
                  }}
                />
                <Bar dataKey="count" name="Leads" radius={[0, 6, 6, 0]}>
                  {stats.byStatus.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status] || "#6366f1"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
