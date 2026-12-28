import fs from "fs";
import os from "os";
import path from "path";
import { google } from "googleapis";
import { MOCK_LEADS } from "@/lib/mock-leads";
import { todayIsoDate } from "@/lib/utils";
import {
  PIPELINE_STATUSES,
  SHEET_COLUMNS,
  type EmailType,
  type Lead,
  type LeadsApiResponse,
  type PipelineStatus,
  type Priority,
  type Segment,
} from "@/types/lead";

const TAB_NAME = process.env.GOOGLE_SHEETS_TAB_NAME || "Leads_Pipeline";
const SPREADSHEET_ID = (process.env.GOOGLE_SHEETS_SPREADSHEET_ID || "").trim();
const SERVICE_EMAIL = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "").trim();
const PRIVATE_KEY = (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n").trim();

const LOCAL_DEMO_FILE = path.join(process.cwd(), ".data", "demo-leads.json");
const TMP_DEMO_FILE = path.join(os.tmpdir(), "edupay-demo-leads.json");

const globalForDemo = globalThis as unknown as { __edupayLeadFlowMockLeads?: Lead[] };

function readDemoLeadsFromDisk(): Lead[] | null {
  for (const filePath of [LOCAL_DEMO_FILE, TMP_DEMO_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf8");
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as Lead[];
        }
      }
    } catch {
      // Ignore unreadable path and try next
    }
  }
  return null;
}

function persistDemoLeadsToDisk(leads: Lead[]): void {
  const payload = JSON.stringify(leads, null, 2);
  try {
    fs.mkdirSync(path.dirname(LOCAL_DEMO_FILE), { recursive: true });
    fs.writeFileSync(LOCAL_DEMO_FILE, payload, "utf8");
    return;
  } catch {
    // Read-only filesystem (e.g. serverless), fall back to /tmp
  }
  try {
    fs.writeFileSync(TMP_DEMO_FILE, payload, "utf8");
  } catch {
    // Ignore if ephemeral storage is unavailable
  }
}

function getDemoLeadsStore(): Lead[] {
  if (!globalForDemo.__edupayLeadFlowMockLeads) {
    globalForDemo.__edupayLeadFlowMockLeads =
      readDemoLeadsFromDisk() || MOCK_LEADS.map((l) => ({ ...l }));
  }
  return globalForDemo.__edupayLeadFlowMockLeads;
}

export function isSheetsConfigured(): boolean {
  return Boolean(SPREADSHEET_ID && SERVICE_EMAIL && PRIVATE_KEY.includes("PRIVATE KEY"));
}

function getSheetsClient() {
  const auth = new google.auth.JWT({
    email: SERVICE_EMAIL,
    key: PRIVATE_KEY,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return google.sheets({ version: "v4", auth });
}

function rowToLead(row: string[]): Lead {
  const get = (idx: number) => (row[idx] ?? "").toString().trim();
  const statusVal = get(14) as PipelineStatus;
  const priorityVal = get(15) as Priority;
  const segmentVal = get(2) as Segment;
  const emailTypeVal = get(8) as EmailType;

  return {
    Lead_ID: get(0),
    Institution_Name: get(1),
    Segment:
      segmentVal === "K-12 School" ||
      segmentVal === "College" ||
      segmentVal === "Private University"
        ? segmentVal
        : "K-12 School",
    Bengaluru_Location: get(3),
    Website: get(4),
    Decision_Maker: get(5),
    Role_Title: get(6),
    Contact_Email: get(7),
    Email_Type: emailTypeVal === "Direct" ? "Direct" : "Official Dept",
    Contact_Phone: get(9),
    Fee_Complexity_Hook: get(10),
    Psychology_Angle: get(11),
    Email_Subject: get(12),
    Email_Draft_Body: get(13),
    Pipeline_Status: PIPELINE_STATUSES.includes(statusVal) ? statusVal : "New Lead",
    Priority:
      priorityVal === "High" || priorityVal === "Medium" || priorityVal === "Low"
        ? priorityVal
        : "Medium",
    Next_Action_Date: get(16),
    Last_Updated: get(17) || todayIsoDate(),
    Demo_Notes: get(18),
    Source_URL: get(19),
  };
}

function leadToRow(lead: Lead): string[] {
  return SHEET_COLUMNS.map((col) => String(lead[col] ?? ""));
}

function formatSheetsError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("429") || msg.toLowerCase().includes("quota")) {
    return "Google Sheets API quota reached — showing cached demo data. Please wait a minute and click Sync Now.";
  }
  if (msg.includes("403") || msg.toLowerCase().includes("permission")) {
    return `Permission denied on Google Sheet. Share it with ${SERVICE_EMAIL} as Editor.`;
  }
  if (msg.includes("404")) {
    return `Spreadsheet or tab '${TAB_NAME}' not found. Check GOOGLE_SHEETS_SPREADSHEET_ID and tab name.`;
  }
  return `Google Sheets connection error: ${msg.slice(0, 160)}`;
}

export async function fetchAllLeads(): Promise<LeadsApiResponse> {
  const lastSyncedAt = new Date().toISOString();

  if (!isSheetsConfigured()) {
    return {
      leads: getDemoLeadsStore().map((l) => ({ ...l })),
      mode: "demo",
      tabName: TAB_NAME,
      lastSyncedAt,
    };
  }

  try {
    const sheets = getSheetsClient();
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${TAB_NAME}'!A2:T1000`,
    });
    const rows = (res.data.values || []) as string[][];
    const leads = rows
      .filter((r) => r && r[0] && String(r[0]).trim().length > 0)
      .map(rowToLead);

    return {
      leads,
      mode: "google_sheets",
      spreadsheetId: SPREADSHEET_ID,
      tabName: TAB_NAME,
      lastSyncedAt,
    };
  } catch (err) {
    return {
      leads: getDemoLeadsStore().map((l) => ({ ...l })),
      mode: "demo",
      spreadsheetId: SPREADSHEET_ID,
      tabName: TAB_NAME,
      lastSyncedAt,
      warning: formatSheetsError(err),
    };
  }
}

export async function fetchLeadById(
  leadId: string
): Promise<{ lead: Lead | null; mode: "google_sheets" | "demo"; warning?: string }> {
  const all = await fetchAllLeads();
  const lead = all.leads.find((l) => l.Lead_ID === leadId) || null;
  return { lead, mode: all.mode, warning: all.warning };
}

export async function updateLeadById(
  leadId: string,
  updates: Partial<Lead>,
  fallbackLead?: Partial<Lead>
): Promise<{ lead: Lead | null; mode: "google_sheets" | "demo"; error?: string }> {
  const sanitizedUpdates: Partial<Lead> = {
    ...updates,
    Lead_ID: leadId, // Never allow mutating primary key
    Last_Updated: updates.Last_Updated || todayIsoDate(),
  };

  if (!isSheetsConfigured()) {
    const store = getDemoLeadsStore();
    const idx = store.findIndex((l) => l.Lead_ID === leadId);
    if (idx === -1) {
      if (fallbackLead && (fallbackLead.Institution_Name || fallbackLead.Contact_Email)) {
        const upserted: Lead = {
          Lead_ID: leadId,
          Institution_Name: fallbackLead.Institution_Name || "Discovered Institution",
          Segment: fallbackLead.Segment || "K-12 School",
          Bengaluru_Location: fallbackLead.Bengaluru_Location || "Bengaluru",
          Website: fallbackLead.Website || "",
          Decision_Maker: fallbackLead.Decision_Maker || "Administration Team",
          Role_Title: fallbackLead.Role_Title || "Administration Office",
          Contact_Email: fallbackLead.Contact_Email || "",
          Email_Type: fallbackLead.Email_Type || "Official Dept",
          Contact_Phone: fallbackLead.Contact_Phone || "",
          Fee_Complexity_Hook: fallbackLead.Fee_Complexity_Hook || "",
          Psychology_Angle: fallbackLead.Psychology_Angle || "",
          Email_Subject: fallbackLead.Email_Subject || "",
          Email_Draft_Body: fallbackLead.Email_Draft_Body || "",
          Pipeline_Status: fallbackLead.Pipeline_Status || "New Lead",
          Priority: fallbackLead.Priority || "Medium",
          Next_Action_Date: fallbackLead.Next_Action_Date || todayIsoDate(),
          Last_Updated: todayIsoDate(),
          Demo_Notes: fallbackLead.Demo_Notes || "",
          Source_URL: fallbackLead.Source_URL || "",
          ...sanitizedUpdates,
        };
        store.unshift(upserted);
        persistDemoLeadsToDisk(store);
        return { lead: upserted, mode: "demo" };
      }
      return { lead: null, mode: "demo", error: `Lead '${leadId}' not found.` };
    }
    const updated: Lead = { ...store[idx], ...sanitizedUpdates };
    store[idx] = updated;
    persistDemoLeadsToDisk(store);
    return { lead: updated, mode: "demo" };
  }

  try {
    const sheets = getSheetsClient();
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${TAB_NAME}'!A2:T1000`,
    });
    const rows = (res.data.values || []) as string[][];
    const rowIdx = rows.findIndex((r) => (r[0] || "").toString().trim() === leadId);
    if (rowIdx === -1) {
      return { lead: null, mode: "google_sheets", error: `Lead '${leadId}' not found in sheet.` };
    }

    const existing = rowToLead(rows[rowIdx]);
    const updated: Lead = { ...existing, ...sanitizedUpdates };
    const sheetRowNumber = rowIdx + 2; // A2 is row 2

    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${TAB_NAME}'!A${sheetRowNumber}:T${sheetRowNumber}`,
      valueInputOption: "USER_ENTERED",
      requestBody: {
        values: [leadToRow(updated)],
      },
    });

    return {
      lead: updated,
      mode: "google_sheets",
    };
  } catch (err) {
    return {
      lead: null,
      mode: "google_sheets",
      error: formatSheetsError(err),
    };
  }
}

function normalizeDomain(urlOrDomain?: string): string {
  if (!urlOrDomain) return "";
  try {
    const raw = /^https?:\/\//i.test(urlOrDomain) ? urlOrDomain : `https://${urlOrDomain}`;
    return new URL(raw).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return urlOrDomain.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0].toLowerCase();
  }
}

export async function appendLeads(newLeads: Lead[]): Promise<{
  added: Lead[];
  skippedDuplicates: number;
  mode: "google_sheets" | "demo";
  error?: string;
}> {
  if (newLeads.length === 0) {
    return {
      added: [],
      skippedDuplicates: 0,
      mode: isSheetsConfigured() ? "google_sheets" : "demo",
    };
  }

  const existing = await fetchAllLeads();
  const seenDomains = new Set<string>();
  let maxNum = 0;

  for (const l of existing.leads) {
    const dom = normalizeDomain(l.Website || l.Source_URL);
    if (dom) seenDomains.add(dom);
    const m = /^ED-(\d+)$/i.exec(l.Lead_ID);
    if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
  }

  const toAdd: Lead[] = [];
  let skippedDuplicates = 0;

  for (const candidate of newLeads) {
    const dom = normalizeDomain(candidate.Website || candidate.Source_URL);
    if (dom && seenDomains.has(dom)) {
      skippedDuplicates += 1;
      continue;
    }
    if (dom) seenDomains.add(dom);
    maxNum += 1;
    toAdd.push({
      ...candidate,
      Lead_ID: `ED-${String(maxNum).padStart(3, "0")}`,
      Last_Updated: candidate.Last_Updated || todayIsoDate(),
    });
  }

  if (toAdd.length === 0) {
    return { added: [], skippedDuplicates, mode: existing.mode };
  }

  if (!isSheetsConfigured()) {
    const store = getDemoLeadsStore();
    store.unshift(...toAdd);
    persistDemoLeadsToDisk(store);
    return { added: toAdd, skippedDuplicates, mode: "demo" };
  }

  try {
    const sheets = getSheetsClient();
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${TAB_NAME}'!A:T`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: toAdd.map(leadToRow),
      },
    });
    return { added: toAdd, skippedDuplicates, mode: "google_sheets" };
  } catch (err) {
    // Keep app usable by adding to demo store and surfacing the Sheet error cleanly
    const store = getDemoLeadsStore();
    store.unshift(...toAdd);
    persistDemoLeadsToDisk(store);
    return {
      added: toAdd,
      skippedDuplicates,
      mode: "demo",
      error: formatSheetsError(err),
    };
  }
}

