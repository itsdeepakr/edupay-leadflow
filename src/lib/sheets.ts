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

const LOCAL_DEMO_FILE = path.join(process.cwd(), ".data", "demo-leads.json");
const TMP_DEMO_FILE = path.join(os.tmpdir(), "edupay-demo-leads.json");
const ENV_LOCAL_FILE = path.join(process.cwd(), ".env.local");

export interface SheetsEnvConfig {
  spreadsheetId: string;
  tabName: string;
  serviceEmail: string;
  privateKey: string;
}

function readEnvLocalOverrides(): Record<string, string> {
  const map: Record<string, string> = {};
  try {
    if (!fs.existsSync(ENV_LOCAL_FILE)) return map;
    const raw = fs.readFileSync(ENV_LOCAL_FILE, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      map[key] = val;
    }
  } catch {
    // Ignore read-only serverless filesystem
  }
  return map;
}

export function extractSpreadsheetId(raw: string): string {
  const trimmed = (raw || "").trim();
  const m = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (m) return m[1];
  return trimmed;
}

export function getSheetsEnv(): SheetsEnvConfig {
  const fileEnv = readEnvLocalOverrides();
  const pick = (key: string, fallback = "") =>
    ((process.env[key] ?? "").trim() || (fileEnv[key] ?? "").trim() || fallback);

  return {
    spreadsheetId: extractSpreadsheetId(pick("GOOGLE_SHEETS_SPREADSHEET_ID")),
    tabName: pick("GOOGLE_SHEETS_TAB_NAME", "Leads_Pipeline"),
    serviceEmail: pick("GOOGLE_SERVICE_ACCOUNT_EMAIL"),
    privateKey: pick("GOOGLE_PRIVATE_KEY").replace(/\\n/g, "\n").trim(),
  };
}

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
  const env = getSheetsEnv();
  return Boolean(
    env.spreadsheetId && env.serviceEmail && env.privateKey.includes("PRIVATE KEY")
  );
}

function getSheetsClient(override?: SheetsEnvConfig) {
  const env = override || getSheetsEnv();
  const auth = new google.auth.JWT({
    email: env.serviceEmail,
    key: env.privateKey,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return { sheets: google.sheets({ version: "v4", auth }), env };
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

function formatSheetsError(err: unknown, env?: SheetsEnvConfig): string {
  const cfg = env || getSheetsEnv();
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("429") || msg.toLowerCase().includes("quota")) {
    return "Google Sheets API quota reached — showing cached data. Please wait a minute and click Sync Now.";
  }
  if (msg.includes("403") || msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("does not have permission")) {
    return `Permission denied on Google Sheet. Share it with ${cfg.serviceEmail || "your Service Account email"} as Editor.`;
  }
  if (msg.includes("404") || msg.toLowerCase().includes("unable to parse range")) {
    return `Spreadsheet or tab '${cfg.tabName}' not found. Check Spreadsheet ID and make sure a tab named '${cfg.tabName}' exists.`;
  }
  return `Google Sheets connection error: ${msg.slice(0, 180)}`;
}

export async function fetchAllLeads(): Promise<LeadsApiResponse> {
  const lastSyncedAt = new Date().toISOString();
  const env = getSheetsEnv();

  if (!isSheetsConfigured()) {
    return {
      leads: getDemoLeadsStore().map((l) => ({ ...l })),
      mode: "demo",
      tabName: env.tabName,
      lastSyncedAt,
    };
  }

  try {
    const { sheets } = getSheetsClient(env);
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: env.spreadsheetId,
      range: `'${env.tabName}'!A2:T1000`,
    });
    const rows = (res.data.values || []) as string[][];
    const leads = rows
      .filter((r) => r && r[0] && String(r[0]).trim().length > 0)
      .map(rowToLead);

    return {
      leads,
      mode: "google_sheets",
      spreadsheetId: env.spreadsheetId,
      tabName: env.tabName,
      lastSyncedAt,
    };
  } catch (err) {
    return {
      leads: getDemoLeadsStore().map((l) => ({ ...l })),
      mode: "demo",
      spreadsheetId: env.spreadsheetId,
      tabName: env.tabName,
      lastSyncedAt,
      warning: formatSheetsError(err, env),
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
    Lead_ID: leadId,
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

  const env = getSheetsEnv();
  try {
    const { sheets } = getSheetsClient(env);
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: env.spreadsheetId,
      range: `'${env.tabName}'!A2:T1000`,
    });
    const rows = (res.data.values || []) as string[][];
    const rowIdx = rows.findIndex((r) => (r[0] || "").toString().trim() === leadId);
    if (rowIdx === -1) {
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
        await sheets.spreadsheets.values.append({
          spreadsheetId: env.spreadsheetId,
          range: `'${env.tabName}'!A:T`,
          valueInputOption: "USER_ENTERED",
          insertDataOption: "INSERT_ROWS",
          requestBody: { values: [leadToRow(upserted)] },
        });
        return { lead: upserted, mode: "google_sheets" };
      }
      return { lead: null, mode: "google_sheets", error: `Lead '${leadId}' not found in sheet.` };
    }

    const existing = rowToLead(rows[rowIdx]);
    const updated: Lead = { ...existing, ...sanitizedUpdates };
    const sheetRowNumber = rowIdx + 2;

    await sheets.spreadsheets.values.update({
      spreadsheetId: env.spreadsheetId,
      range: `'${env.tabName}'!A${sheetRowNumber}:T${sheetRowNumber}`,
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
      error: formatSheetsError(err, env),
    };
  }
}

export async function createLead(input: Partial<Lead>): Promise<{
  lead: Lead;
  mode: "google_sheets" | "demo";
  error?: string;
}> {
  const existing = await fetchAllLeads();
  let maxNum = 0;
  for (const l of existing.leads) {
    const m = /^ED-(\d+)$/i.exec(l.Lead_ID);
    if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
  }
  const today = todayIsoDate();
  const lead: Lead = {
    Lead_ID: `ED-${String(maxNum + 1).padStart(3, "0")}`,
    Institution_Name: (input.Institution_Name || "").trim() || "New Institution",
    Segment: input.Segment || "K-12 School",
    Bengaluru_Location: (input.Bengaluru_Location || "").trim() || "Bengaluru",
    Website: (input.Website || "").trim(),
    Decision_Maker: (input.Decision_Maker || "").trim() || "Administration Office",
    Role_Title: (input.Role_Title || "").trim() || "Principal / Accounts Head",
    Contact_Email: (input.Contact_Email || "").trim(),
    Email_Type: input.Email_Type || "Official Dept",
    Contact_Phone: (input.Contact_Phone || "").trim(),
    Fee_Complexity_Hook: (input.Fee_Complexity_Hook || "").trim(),
    Psychology_Angle: (input.Psychology_Angle || "").trim() || "Operational Efficiency",
    Email_Subject: (input.Email_Subject || "").trim(),
    Email_Draft_Body: (input.Email_Draft_Body || "").trim(),
    Pipeline_Status: input.Pipeline_Status || "New Lead",
    Priority: input.Priority || "Medium",
    Next_Action_Date: (input.Next_Action_Date || "").trim() || today,
    Last_Updated: today,
    Demo_Notes: (input.Demo_Notes || "").trim(),
    Source_URL: (input.Source_URL || "").trim(),
  };

  if (!isSheetsConfigured()) {
    const store = getDemoLeadsStore();
    store.unshift(lead);
    persistDemoLeadsToDisk(store);
    return { lead, mode: "demo" };
  }

  const env = getSheetsEnv();
  try {
    const { sheets } = getSheetsClient(env);
    await sheets.spreadsheets.values.append({
      spreadsheetId: env.spreadsheetId,
      range: `'${env.tabName}'!A:T`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [leadToRow(lead)] },
    });
    return { lead, mode: "google_sheets" };
  } catch (err) {
    const store = getDemoLeadsStore();
    store.unshift(lead);
    persistDemoLeadsToDisk(store);
    return { lead, mode: "demo", error: formatSheetsError(err, env) };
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

  const env = getSheetsEnv();
  try {
    const { sheets } = getSheetsClient(env);
    await sheets.spreadsheets.values.append({
      spreadsheetId: env.spreadsheetId,
      range: `'${env.tabName}'!A:T`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: toAdd.map(leadToRow),
      },
    });
    return { added: toAdd, skippedDuplicates, mode: "google_sheets" };
  } catch (err) {
    const store = getDemoLeadsStore();
    store.unshift(...toAdd);
    persistDemoLeadsToDisk(store);
    return {
      added: toAdd,
      skippedDuplicates,
      mode: "demo",
      error: formatSheetsError(err, env),
    };
  }
}

export function saveSheetsEnvToFile(input: {
  spreadsheetId: string;
  tabName?: string;
  serviceEmail: string;
  privateKey?: string;
}): { savedToDisk: boolean; config: { spreadsheetId: string; tabName: string; serviceEmail: string; hasPrivateKey: boolean } } {
  const existingEnv = getSheetsEnv();
  const spreadsheetId = extractSpreadsheetId(input.spreadsheetId);
  const tabName = (input.tabName || "Leads_Pipeline").trim() || "Leads_Pipeline";
  const serviceEmail = input.serviceEmail.trim();
  const rawKey = (input.privateKey || "").trim();
  const privateKey = rawKey
    ? rawKey.replace(/\r?\n/g, "\\n")
    : existingEnv.privateKey.replace(/\r?\n/g, "\\n");

  // Update live process.env immediately
  process.env.GOOGLE_SHEETS_SPREADSHEET_ID = spreadsheetId;
  process.env.GOOGLE_SHEETS_TAB_NAME = tabName;
  process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = serviceEmail;
  if (privateKey) {
    process.env.GOOGLE_PRIVATE_KEY = privateKey;
  }

  let savedToDisk = false;
  try {
    let lines: string[] = [];
    if (fs.existsSync(ENV_LOCAL_FILE)) {
      lines = fs.readFileSync(ENV_LOCAL_FILE, "utf8").split(/\r?\n/);
    }
    const updates: Record<string, string> = {
      GOOGLE_SHEETS_SPREADSHEET_ID: spreadsheetId,
      GOOGLE_SHEETS_TAB_NAME: tabName,
      GOOGLE_SERVICE_ACCOUNT_EMAIL: serviceEmail,
    };
    if (privateKey) {
      updates.GOOGLE_PRIVATE_KEY = `"${privateKey}"`;
    }
    const seen = new Set<string>();
    const nextLines = lines.map((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return line;
      const eq = trimmed.indexOf("=");
      if (eq === -1) return line;
      const key = trimmed.slice(0, eq).trim();
      if (key in updates) {
        seen.add(key);
        return `${key}=${updates[key]}`;
      }
      return line;
    });
    for (const [k, v] of Object.entries(updates)) {
      if (!seen.has(k)) nextLines.push(`${k}=${v}`);
    }
    fs.writeFileSync(ENV_LOCAL_FILE, nextLines.join("\n").replace(/\n+$/, "\n"), "utf8");
    savedToDisk = true;
  } catch {
    savedToDisk = false;
  }

  return {
    savedToDisk,
    config: {
      spreadsheetId,
      tabName,
      serviceEmail,
      hasPrivateKey: Boolean(privateKey.includes("PRIVATE KEY")),
    },
  };
}

export async function testAndSyncSheet(seedIfEmpty = true): Promise<{
  ok: boolean;
  message: string;
  rowCount: number;
  seededCount: number;
  spreadsheetTitle?: string;
  tabName: string;
}> {
  const env = getSheetsEnv();
  if (!isSheetsConfigured()) {
    return {
      ok: false,
      message:
        "Missing Google Sheets credentials. Provide Spreadsheet ID, Service Account Email, and Private Key (or upload the JSON key file).",
      rowCount: 0,
      seededCount: 0,
      tabName: env.tabName,
    };
  }

  try {
    const { sheets } = getSheetsClient(env);
    const meta = await sheets.spreadsheets.get({
      spreadsheetId: env.spreadsheetId,
      fields: "properties.title,sheets.properties.title",
    });
    const spreadsheetTitle = meta.data.properties?.title || "Google Sheet";
    const sheetTitles = (meta.data.sheets || []).map((s) => s.properties?.title || "");

    if (!sheetTitles.includes(env.tabName)) {
      return {
        ok: false,
        message: `Connected to '${spreadsheetTitle}', but tab '${env.tabName}' was not found. Available tabs: ${sheetTitles.join(", ") || "none"}.`,
        rowCount: 0,
        seededCount: 0,
        spreadsheetTitle,
        tabName: env.tabName,
      };
    }

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: env.spreadsheetId,
      range: `'${env.tabName}'!A1:T1000`,
    });
    const allRows = (res.data.values || []) as string[][];

    // Auto-create header row A1:T1 if empty
    let seededCount = 0;
    if (allRows.length === 0) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: env.spreadsheetId,
        range: `'${env.tabName}'!A1:T1`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [[...SHEET_COLUMNS]] },
      });
    }

    const dataRows = allRows.slice(1).filter((r) => r && r[0] && String(r[0]).trim());

    if (seedIfEmpty && dataRows.length === 0) {
      const demoLeads = getDemoLeadsStore();
      await sheets.spreadsheets.values.append({
        spreadsheetId: env.spreadsheetId,
        range: `'${env.tabName}'!A:T`,
        valueInputOption: "USER_ENTERED",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: demoLeads.map(leadToRow) },
      });
      seededCount = demoLeads.length;
    }

    const finalCount = dataRows.length + seededCount;
    return {
      ok: true,
      message:
        seededCount > 0
          ? `Connected to '${spreadsheetTitle}' (${env.tabName}) and synced ${seededCount} lead(s) + 20-column headers!`
          : `Connected to '${spreadsheetTitle}' (${env.tabName}) — ${finalCount} live lead row(s) found.`,
      rowCount: finalCount,
      seededCount,
      spreadsheetTitle,
      tabName: env.tabName,
    };
  } catch (err) {
    return {
      ok: false,
      message: formatSheetsError(err, env),
      rowCount: 0,
      seededCount: 0,
      tabName: env.tabName,
    };
  }
}


