import type { EmailType, PipelineStatus, Priority, Segment } from "@/types/lead";
import { cn } from "@/lib/utils";

export const STATUS_STYLES: Record<PipelineStatus, string> = {
  "New Lead": "bg-[#F4F0E8] text-[#594F52] border-[#E8E1D9]",
  "Draft Ready": "bg-[#FBF0F2] text-[#9B1C2E] border-[#EBC8CE]",
  "Email Sent": "bg-[#F6F1F1] text-[#6E3B42] border-[#E3D1D3]",
  Replied: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  "Demo Scheduled": "bg-[#9B1C2E] text-white border-[#7D1524]",
  Negotiation: "bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]",
  Won: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
  Lost: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
};

export const PRIORITY_STYLES: Record<Priority, string> = {
  High: "bg-[#FEF2F2] text-[#9B1C2E] border-[#EBC8CE]",
  Medium: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
  Low: "bg-[#F4F0E8] text-[#6E6366] border-[#E8E1D9]",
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
          ? "bg-[#ECFDF5] text-[#047857] ring-1 ring-inset ring-[#A7F3D0]"
          : "bg-[#F4F0E8] text-[#6E6366] ring-1 ring-inset ring-[#E8E1D9]"
      )}
    >
      {type}
    </span>
  );
}

export function SegmentBadge({ segment }: { segment: Segment }) {
  const color =
    segment === "Private University"
      ? "bg-[#FBF0F2] text-[#9B1C2E] ring-1 ring-inset ring-[#EBC8CE]"
      : segment === "College"
      ? "bg-[#F4F0E8] text-[#1E191A] ring-1 ring-inset ring-[#E8E1D9]"
      : "bg-[#FFFBEB] text-[#92400E] ring-1 ring-inset ring-[#FDE68A]";
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-medium", color)}>
      {segment}
    </span>
  );
}
