import type { EmailType, PipelineStatus, Priority, Segment } from "@/types/lead";
import { cn } from "@/lib/utils";

export const STATUS_STYLES: Record<PipelineStatus, string> = {
  "New Lead": "bg-slate-100 text-slate-700 border-slate-200",
  "Draft Ready": "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Email Sent": "bg-sky-50 text-sky-700 border-sky-200",
  Replied: "bg-amber-50 text-amber-800 border-amber-200",
  "Demo Scheduled": "bg-violet-50 text-violet-700 border-violet-200",
  Negotiation: "bg-orange-50 text-orange-800 border-orange-200",
  Won: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Lost: "bg-rose-50 text-rose-700 border-rose-200",
};

export const PRIORITY_STYLES: Record<Priority, string> = {
  High: "bg-rose-50 text-rose-700 border-rose-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  Low: "bg-slate-100 text-slate-600 border-slate-200",
};

export function StatusPill({ status, className }: { status: PipelineStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        STATUS_STYLES[status],
        className
      )}
    >
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        PRIORITY_STYLES[priority]
      )}
    >
      {priority}
    </span>
  );
}

export function EmailTypeBadge({ type }: { type: EmailType }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium",
        type === "Direct"
          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
          : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200"
      )}
    >
      {type}
    </span>
  );
}

export function SegmentBadge({ segment }: { segment: Segment }) {
  const color =
    segment === "Private University"
      ? "bg-indigo-50 text-indigo-700"
      : segment === "College"
      ? "bg-blue-50 text-blue-700"
      : "bg-teal-50 text-teal-700";
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium", color)}>
      {segment}
    </span>
  );
}
