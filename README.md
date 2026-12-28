# EduPay LeadFlow — Education Payment Gateway Sales Command Center

A crisp, demo-ready Next.js (App Router) CRM and outreach command center backed by **Google Sheets API v4** (`Leads_Pipeline`, 20 columns A–T) — tailored for pitching split-settlement payment gateways to schools, colleges, and private universities in **Bengaluru**.

Runs out-of-the-box in **Demo Mode** (zero credentials needed) with a realistic 12-institution Bengaluru dataset, and flips live the moment you add your Google Service Account credentials to `.env.local`.

---

## Quick Start (30 Seconds)

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3001`.

---

## 5-Minute Google Service Account Setup (Live Google Sheet Sync)

1. **Create a Google Cloud Project** at [console.cloud.google.com](https://console.cloud.google.com).
2. **Enable the Google Sheets API** (`APIs & Services → Library → Google Sheets API → Enable`).
3. **Create a Service Account** (`IAM & Admin → Service Accounts → Create Service Account`):
   * Name it e.g. `edupay-leadflow-sync`.
   * Skip optional IAM role assignments → click **Done**.
4. **Download JSON Key**:
   * Click the service account → **Keys** tab → **Add Key → Create new key → JSON**.
   * From the downloaded JSON, copy `client_email` and `private_key`.
5. **Share Your Google Sheet as Editor**:
   * Open your spreadsheet containing the tab **`Leads_Pipeline`** with exact columns `A–T`:
     `Lead_ID | Institution_Name | Segment | Bengaluru_Location | Website | Decision_Maker | Role_Title | Contact_Email | Email_Type | Contact_Phone | Fee_Complexity_Hook | Psychology_Angle | Email_Subject | Email_Draft_Body | Pipeline_Status | Priority | Next_Action_Date | Last_Updated | Demo_Notes | Source_URL`
   * Click **Share** → paste the `client_email` → set role to **Editor** → **Send**.
6. **Paste Credentials into `.env.local`**:
   * Copy the Spreadsheet ID from the URL: `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`
   * Fill in:
     ```env
     GOOGLE_SHEETS_SPREADSHEET_ID=your_spreadsheet_id
     GOOGLE_SHEETS_TAB_NAME=Leads_Pipeline
     GOOGLE_SERVICE_ACCOUNT_EMAIL=edupay-leadflow-sync@your-project.iam.gserviceaccount.com
     GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
     ```
7. Restart `npm run dev` (or redeploy on Vercel) and click **Sync Now** — the Demo Mode banner disappears automatically and every edit writes directly to your sheet!

---

## Email Sending Modes (Settings Modal)

1. **Safe Demo / Gmail Compose Mode (Default):** Simulates sends cleanly with toast confirmation and updates `Pipeline_Status` → `Email Sent`, plus provides one-click **Open Gmail Compose** and **`mailto:`** links. Zero risk of emailing real principals during live client demos.
2. **Live Send (Nodemailer SMTP / Gmail API OAuth):** Configure `SMTP_*` or `GMAIL_OAUTH_*` in `.env.local`, toggle to **Live Send** in Settings, and emails dispatch server-side while automatically updating the Google Sheet row.

---

## API Routes

| Route | Method | Description |
| :--- | :--- | :--- |
| `/api/leads` | `GET` | Fetches all rows (`Leads_Pipeline!A2:T1000`) or Demo Fallback dataset |
| `/api/leads/[id]` | `GET`, `PATCH` | Reads or updates a single row matched by `Lead_ID`, stamping `Last_Updated` |
| `/api/send-email` | `POST` | Sends email (Safe Demo or Live SMTP/Gmail) and sets `Pipeline_Status = Email Sent` |
| `/api/stats` | `GET` | Computes live KPI totals, segment breakdown, and conversion stage counts |

---

## Build & Typecheck

```bash
npm run typecheck
npm run build
npm run start
```
