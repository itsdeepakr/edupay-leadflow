"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Plus, X } from "lucide-react";
import {
  EMAIL_TYPES,
  PIPELINE_STATUSES,
  PRIORITIES,
  SEGMENTS,
  type EmailType,
  type Lead,
  type PipelineStatus,
  type Priority,
  type Segment,
} from "@/types/lead";

interface AddLeadModalProps {
  open: boolean;
  sheetsMode: "google_sheets" | "demo";
  onClose: () => void;
  onCreated: (lead: Lead, mode: "google_sheets" | "demo", error?: string) => void;
}

export function AddLeadModal({ open, sheetsMode, onClose, onCreated }: AddLeadModalProps) {
  const [name, setName] = useState("");
  const [segment, setSegment] = useState<Segment>("K-12 School");
  const [location, setLocation] = useState("Bengaluru");
  const [website, setWebsite] = useState("");
  const [dm, setDm] = useState("");
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [emailType, setEmailType] = useState<EmailType>("Official Dept");
  const [phone, setPhone] = useState("");
  const [priority, setPriority] = useState<Priority>("High");
  const [status, setStatus] = useState<PipelineStatus>("New Lead");
  const [hook, setHook] = useState("");
  const [angle, setAngle] = useState("Loss Aversion");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErr("Institution Name is required.");
      return;
    }
    setErr(null);
    setSaving(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          Institution_Name: name,
          Segment: segment,
          Bengaluru_Location: location,
          Website: website,
          Source_URL: website,
          Decision_Maker: dm || "Administration Office",
          Role_Title: role || "Principal / Accounts Head",
          Contact_Email: email,
          Email_Type: emailType,
          Contact_Phone: phone,
          Priority: priority,
          Pipeline_Status: status,
          Fee_Complexity_Hook: hook,
          Psychology_Angle: angle,
        }),
      });
      const data = (await res.json()) as {
        lead?: Lead;
        mode?: "google_sheets" | "demo";
        error?: string;
      };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Failed to add lead.");
      }
      onCreated(data.lead, data.mode || "demo", data.error);
      setName("");
      setWebsite("");
      setDm("");
      setRole("");
      setEmail("");
      setPhone("");
      setHook("");
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to save lead.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#1E191A]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-label="Add new lead"
        className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#E8E1D9] bg-[#FFFFFF] shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E8E1D9] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-[#1E191A]">Add New Institution Lead</h2>
            <p className="text-xs text-[#6E6366]">
              Saves straight to{" "}
              {sheetsMode === "google_sheets" ? "Google Sheets (Leads_Pipeline)" : "persistent Demo Store"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#92878A] hover:bg-[#FAF8F4] hover:text-[#1E191A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-3 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">
              Institution Name *
            </label>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Oakridge International School"
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-sm text-[#1E191A] focus:border-[#9B1C2E] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">Segment</label>
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value as Segment)}
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-2.5 text-xs text-[#1E191A]"
            >
              {SEGMENTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">
              Bengaluru Area
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Sarjapur Road"
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">
              Decision Maker
            </label>
            <input
              type="text"
              value={dm}
              onChange={(e) => setDm(e.target.value)}
              placeholder="Principal / Bursar"
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">Role Title</label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Director of Finance"
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">
              Contact Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admissions@school.edu.in"
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">Email Type</label>
            <select
              value={emailType}
              onChange={(e) => setEmailType(e.target.value as EmailType)}
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-2.5 text-xs text-[#1E191A]"
            >
              {EMAIL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">Website</label>
            <input
              type="text"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://school.edu.in"
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 80 ..."
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-2.5 text-xs text-[#1E191A]"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">
              Initial Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as PipelineStatus)}
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-2.5 text-xs text-[#1E191A]"
            >
              {PIPELINE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">
              Psychology Angle
            </label>
            <input
              type="text"
              value={angle}
              onChange={(e) => setAngle(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 text-xs text-[#1E191A]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#6E6366]">
              Fee Complexity Hook
            </label>
            <textarea
              rows={2}
              value={hook}
              onChange={(e) => setHook(e.target.value)}
              placeholder="Multi-campus tuition, transport, hostel split settlements..."
              className="w-full rounded-xl border border-[#E8E1D9] bg-[#FFFEFC] px-3 py-2 text-xs text-[#1E191A]"
            />
          </div>

          {err && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C] sm:col-span-2">
              {err}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E8E1D9] bg-[#FAF8F4] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl border border-[#E8E1D9] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#1E191A]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#9B1C2E] px-4 text-xs font-semibold text-white hover:bg-[#7D1524] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Create Lead
          </button>
        </div>
      </form>
    </div>
  );
}
