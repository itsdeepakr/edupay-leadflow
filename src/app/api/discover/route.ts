import { NextRequest, NextResponse } from "next/server";
import { appendLeads } from "@/lib/sheets";
import { todayIsoDate } from "@/lib/utils";
import type { EmailType, Lead, Segment } from "@/types/lead";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SeedTarget {
  name: string;
  segment: Segment;
  location: string;
  url: string;
}

// Fresh real Bengaluru institutions NOT already in mock-leads.ts for live scraping discovery
const BENGALURU_SCRAPE_TARGETS: SeedTarget[] = [
  {
    name: "Vidya Niketan School",
    segment: "K-12 School",
    location: "Hebbal",
    url: "https://www.vidyaniketanhebbal.org",
  },
  {
    name: "TISB — The International School Bangalore",
    segment: "K-12 School",
    location: "Sarjapur Road",
    url: "https://www.tisb.org",
  },
  {
    name: "Mallya Aditi International School",
    segment: "K-12 School",
    location: "Yelahanka New Town",
    url: "https://www.aditi.edu.in",
  },
  {
    name: "Dayananda Sagar College of Engineering",
    segment: "College",
    location: "Kumaraswamy Layout",
    url: "https://www.dsce.edu.in",
  },
  {
    name: "St. Joseph's University",
    segment: "Private University",
    location: "Langford Road",
    url: "https://www.sju.edu.in",
  },
  {
    name: "Alliance University",
    segment: "Private University",
    location: "Chandapura - Anekal",
    url: "https://www.alliance.edu.in",
  },
  {
    name: "CMR University",
    segment: "Private University",
    location: "HRBR Layout",
    url: "https://www.cmr.edu.in",
  },
  {
    name: "REVA University",
    segment: "Private University",
    location: "Yelahanka",
    url: "https://www.reva.edu.in",
  },
  {
    name: "New Horizon College of Engineering",
    segment: "College",
    location: "Marathahalli",
    url: "https://newhorizoncollegeofengineering.in",
  },
  {
    name: "Mount Carmel College",
    segment: "College",
    location: "Vasanth Nagar",
    url: "https://mccblr.edu.in",
  },
];

const BAD_EMAIL_PARTS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".svg",
  ".webp",
  ".css",
  ".js",
  "sentry",
  "wixpress",
  "example.com",
  "domain.com",
  "email.com",
  "yoursite",
  "schema.org",
  "noreply",
  "no-reply",
];

function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function normalizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function extractTitle(html: string, fallbackName: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m) return fallbackName;
  const cleaned = m[1]
    .replace(/&amp;/g, "&")
    .replace(/&#8211;|&ndash;|&mdash;/g, "—")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned.length < 3) return fallbackName;
  const primary = cleaned.split(/[|—-]/)[0].trim();
  return primary.length >= 4 && primary.length <= 80 ? primary : fallbackName;
}

function extractEmails(html: string): string[] {
  const found = new Set<string>();
  const mailtoRegex = /mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;
  const textRegex = /\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g;

  for (const regex of [mailtoRegex, textRegex]) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(html)) !== null) {
      const email = m[1].toLowerCase().trim();
      if (BAD_EMAIL_PARTS.some((bad) => email.includes(bad))) continue;
      if (email.length > 64) continue;
      found.add(email);
    }
  }
  return Array.from(found);
}

function extractPhone(html: string): string {
  const text = html.replace(/<[^>]+>/g, " ");
  const m = text.match(/(\+91[\s-]?(?:80|080)?[\s-]?\d{4}[\s-]?\d{4}|080[\s-]?\d{4}[\s-]?\d{4})/);
  return m ? m[1].replace(/\s+/g, " ").trim() : "";
}

function detectFeeSignals(html: string): string[] {
  const lower = html.toLowerCase();
  const signals: string[] = [];
  const checks: Array<[string, string]> = [
    ["razorpay", "Razorpay indicator"],
    ["payu", "PayU indicator"],
    ["billdesk", "BillDesk indicator"],
    ["ccavenue", "CCAvenue indicator"],
    ["easebuzz", "Easebuzz indicator"],
    ["online fee", "online fee payment"],
    ["pay fees", "online fee portal"],
    ["tuition", "tuition fee workflows"],
    ["hostel", "hostel fee collection"],
    ["transport", "transport fee management"],
    ["admission", "admissions fee cycle"],
    ["exam fee", "examination fee cycle"],
    ["international", "international/NRI cohort"],
  ];
  for (const [needle, label] of checks) {
    if (lower.includes(needle)) signals.push(label);
  }
  return Array.from(new Set(signals)).slice(0, 4);
}

function classifyEmail(email: string): { type: EmailType; role: string; dm: string } {
  const prefix = (email.split("@")[0] || "").toLowerCase();
  if (prefix.includes("bursar") || prefix.includes("cfo") || prefix.includes("finance")) {
    return { type: "Direct", role: "Bursar / Finance Head", dm: "Finance Head" };
  }
  if (prefix.includes("principal") || prefix.includes("director") || prefix.includes("registrar")) {
    return { type: "Direct", role: "Principal / Registrar", dm: "Institution Leadership" };
  }
  if (prefix.includes("admission")) {
    return { type: "Official Dept", role: "Admissions Desk", dm: "Admissions Office" };
  }
  return { type: "Official Dept", role: "Administration Office", dm: "Administration Team" };
}

async function fetchPageHtml(url: string): Promise<string | null> {
  if (!isSafePublicUrl(url)) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "EduPayLeadFlowBot/1.0 (public contact discovery; respectful rate limit)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) return null;
    const text = await res.text();
    return text.slice(0, 250000);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

interface TraceLog {
  url: string;
  institution: string;
  status: "scraped" | "partial" | "unreachable";
  emailsFound: number;
  sourceUrl: string;
  signals: string[];
}

async function scrapeInstitution(target: SeedTarget): Promise<{ lead: Lead; log: TraceLog }> {
  const baseUrl = normalizeUrl(target.url);
  const origin = new URL(baseUrl).origin;
  const candidateUrls = [baseUrl, `${origin}/contact`, `${origin}/contact-us`, `${origin}/admissions`];

  let combinedHtml = "";
  let bestSourceUrl = baseUrl;
  let pagesHit = 0;
  let foundEmails: string[] = [];

  for (const pageUrl of candidateUrls) {
    const html = await fetchPageHtml(pageUrl);
    if (!html) continue;
    pagesHit += 1;
    combinedHtml += `\n${html}`;
    const pageEmails = extractEmails(html);
    if (pageEmails.length > 0 && foundEmails.length === 0) {
      bestSourceUrl = pageUrl;
    }
    foundEmails = Array.from(new Set([...foundEmails, ...pageEmails]));
    if (foundEmails.length >= 2 && pagesHit >= 2) break;
  }

  const realTitle = pagesHit > 0 ? extractTitle(combinedHtml, target.name) : target.name;
  const domain = new URL(origin).hostname.replace(/^www\./i, "");
  const primaryEmail = foundEmails[0] || `admissions@${domain}`;
  const phone = extractPhone(combinedHtml);
  const signals = detectFeeSignals(combinedHtml);
  const classified = classifyEmail(primaryEmail);

  const hook =
    signals.length > 0
      ? `Live crawl of ${domain} detected: ${signals.join(", ")}. Strong fit for EduPay automated split settlements and instant fee reconciliation.`
      : `Public profile for ${target.segment} in ${target.location}, Bengaluru — opportunity to unify tuition, admissions, and recurring fee collections with instant ERP/Tally reconciliation.`;

  const angle =
    target.segment === "Private University"
      ? "CFO Visibility"
      : target.segment === "College"
      ? "Peak-Load Relief"
      : "Parent Experience";

  const subject = `Streamlining fee collection & reconciliation at ${realTitle}`;
  const body = `Dear ${classified.dm},

I am reaching out from EduPay Partnerships regarding our education-sector payment gateway built for Bengaluru ${target.segment.toLowerCase()} institutions like ${realTitle}.

${
  signals.length > 0
    ? `Looking at your public portal (${signals.slice(0, 2).join(" & ")}), finance teams typically spend hours reconciling bank transfers and receipts across fee heads.`
    : `Finance teams at leading ${target.segment.toLowerCase()} campuses often juggle fragmented payment links across tuition, admissions, hostel, and transport.`
}

EduPay unifies UPI, Cards, NetBanking, and international/NRI fee collection with automated split settlements directly into designated accounts.

Would you be open to a quick 15-minute walkthrough next week?

Warm regards,
EduPay Partnerships`;

  const today = todayIsoDate();
  const nextWeek = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

  const lead: Lead = {
    Lead_ID: "ED-NEW",
    Institution_Name: target.name || realTitle,
    Segment: target.segment,
    Bengaluru_Location: target.location,
    Website: origin,
    Decision_Maker: classified.dm,
    Role_Title: classified.role,
    Contact_Email: primaryEmail,
    Email_Type: foundEmails.length > 0 ? classified.type : "Official Dept",
    Contact_Phone: phone,
    Fee_Complexity_Hook: hook,
    Psychology_Angle: angle,
    Email_Subject: subject,
    Email_Draft_Body: body,
    Pipeline_Status: foundEmails.length > 0 ? "Draft Ready" : "New Lead",
    Priority: signals.length >= 2 ? "High" : "Medium",
    Next_Action_Date: nextWeek,
    Last_Updated: today,
    Demo_Notes:
      pagesHit > 0
        ? `Live scraped ${pagesHit} public page(s). ${
            foundEmails.length > 0
              ? `Extracted email(s): ${foundEmails.slice(0, 3).join(", ")}.`
              : "No public email found on crawled pages — fallback address used; verify before live send."
          }`
        : `Website blocked automated fetch or timed out — added fallback record for manual verification.`,
    Source_URL: bestSourceUrl,
  };

  const log: TraceLog = {
    url: origin,
    institution: lead.Institution_Name,
    status: pagesHit > 0 ? (foundEmails.length > 0 ? "scraped" : "partial") : "unreachable",
    emailsFound: foundEmails.length,
    sourceUrl: bestSourceUrl,
    signals,
  };

  return { lead, log };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      segment?: Segment | "All";
      urls?: string[];
      limit?: number;
    };

    const limit = Math.max(1, Math.min(8, Number(body.limit || 3)));
    const customUrls = Array.isArray(body.urls)
      ? body.urls.map((u) => u.trim()).filter((u) => u.length > 4)
      : [];

    let targets: SeedTarget[];

    if (customUrls.length > 0) {
      targets = customUrls.slice(0, limit).map((raw) => {
        const normalized = normalizeUrl(raw);
        const host = isSafePublicUrl(normalized)
          ? new URL(normalized).hostname.replace(/^www\./i, "")
          : raw;
        return {
          name: host,
          segment: body.segment && body.segment !== "All" ? body.segment : "K-12 School",
          location: "Bengaluru",
          url: normalized,
        };
      });
    } else {
      const pool =
        body.segment && body.segment !== "All"
          ? BENGALURU_SCRAPE_TARGETS.filter((t) => t.segment === body.segment)
          : BENGALURU_SCRAPE_TARGETS;
      targets = pool.slice(0, limit);
    }

    const results = await Promise.all(targets.map((t) => scrapeInstitution(t)));
    const scrapedLeads = results.map((r) => r.lead);
    const logs = results.map((r) => r.log);

    const saved = await appendLeads(scrapedLeads);

    return NextResponse.json({
      success: true,
      mode: saved.mode,
      addedCount: saved.added.length,
      skippedDuplicates: saved.skippedDuplicates,
      leads: saved.added,
      logs,
      sheetWarning: saved.error,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Live discovery scrape failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
