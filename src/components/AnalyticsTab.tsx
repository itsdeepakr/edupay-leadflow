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
  "New Lead": "#92878A",
  "Draft Ready": "#C84B5B",
  "Email Sent": "#9B1C2E",
  Replied: "#D97706",
  "Demo Scheduled": "#7D1524",
  Negotiation: "#B45309",
  Won: "#047857",
  Lost: "#1E191A",
};

export function AnalyticsTab({ stats }: { stats: StatsApiResponse | null }) {
  if (!stats) {
    return (
      <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-10 text-center text-sm text-[#6E6366] shadow-card">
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
        <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6366]">
            Outreach Reply Rate
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#1E191A]">{replyRate}%</p>
          <p className="mt-1 text-xs text-[#6E6366]">
            {stats.repliedCount} replied or progressed out of {stats.emailsSent} sent
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6366]">
            Lead → Demo Conversion
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#9B1C2E]">
            {demoConversion}%
          </p>
          <p className="mt-1 text-xs text-[#6E6366]">
            {stats.demosScheduled} demos scheduled / active negotiations / won
          </p>
        </div>
        <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6366]">
            Direct Decision-Maker Reach
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#047857]">{directRatio}%</p>
          <p className="mt-1 text-xs text-[#6E6366]">
            {stats.directEmails} Direct vs. {stats.deptEmails} Official Dept emails
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Segment Bar Chart */}
        <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#1E191A]">Leads by Segment</h3>
            <p className="text-xs text-[#6E6366]">
              Total institutions vs. High-priority targets across Bengaluru
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.bySegment}
                margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E1D9" vertical={false} />
                <XAxis
                  dataKey="segment"
                  tick={{ fill: "#6E6366", fontSize: 12 }}
                  axisLine={{ stroke: "#E8E1D9" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#92878A", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#E8E1D9",
                    backgroundColor: "#FFFEFC",
                    color: "#1E191A",
                    boxShadow: "0 10px 25px -8px rgba(30,25,26,0.12)",
                  }}
                />
                <Bar dataKey="count" name="Total Leads" fill="#9B1C2E" radius={[6, 6, 0, 0]} />
                <Bar
                  dataKey="highPriority"
                  name="High Priority"
                  fill="#C84B5B"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pipeline Status Funnel Chart */}
        <div className="rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] p-5 shadow-card">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#1E191A]">
              Pipeline Conversion Stages
            </h3>
            <p className="text-xs text-[#6E6366]">
              Live count per <code className="font-mono text-[#9B1C2E]">Pipeline_Status</code>{" "}
              column from Leads_Pipeline
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.byStatus}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E1D9" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: "#92878A", fontSize: 12 }}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="status"
                  width={108}
                  tick={{ fill: "#1E191A", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#E8E1D9",
                    backgroundColor: "#FFFEFC",
                    color: "#1E191A",
                    boxShadow: "0 10px 25px -8px rgba(30,25,26,0.12)",
                  }}
                />
                <Bar dataKey="count" name="Leads" radius={[0, 6, 6, 0]}>
                  {stats.byStatus.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status] || "#9B1C2E"}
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
