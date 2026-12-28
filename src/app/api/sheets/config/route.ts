import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { getSheetsEnv, isSheetsConfigured, saveSheetsEnvToFile, testAndSyncSheet } from "@/lib/sheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireAuth() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function GET() {
  const session = await requireAuth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const env = getSheetsEnv();
  return NextResponse.json({
    configured: isSheetsConfigured(),
    spreadsheetId: env.spreadsheetId,
    tabName: env.tabName,
    serviceEmail: env.serviceEmail,
    hasPrivateKey: Boolean(env.privateKey.includes("PRIVATE KEY")),
  });
}

export async function POST(req: NextRequest) {
  const session = await requireAuth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      spreadsheetId?: string;
      tabName?: string;
      serviceEmail?: string;
      privateKey?: string;
      seedIfEmpty?: boolean;
    };

    const spreadsheetId = (body.spreadsheetId || "").trim();
    const serviceEmail = (body.serviceEmail || "").trim();
    if (!spreadsheetId || !serviceEmail) {
      return NextResponse.json(
        { error: "Both Spreadsheet ID/URL and Service Account Email are required." },
        { status: 400 }
      );
    }

    const saved = saveSheetsEnvToFile({
      spreadsheetId,
      tabName: body.tabName,
      serviceEmail,
      privateKey: body.privateKey,
    });

    const testResult = await testAndSyncSheet(Boolean(body.seedIfEmpty ?? true));
    return NextResponse.json({
      savedToDisk: saved.savedToDisk,
      config: saved.config,
      test: testResult,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save Google Sheets config.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
