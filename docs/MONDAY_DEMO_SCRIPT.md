# EduPay LeadFlow — Monday 6 PM Demo Script & Submission Approach

**Audience:** Bratin (1:1 product marketing review — gateway for leadership demo after Jan 2nd)  
**App URL:** Your deployed Vercel URL (or local preview)  
**Demo Login:** `admin` / `password` (1-click **Auto-fill** on `/login`)

---

## 1. Opening Hook (30 sec) — Landing Page (`/`)
> *"Bratin, you asked for a **small, explainable web app** tailored for pitching our education-sector payment gateway in Bengaluru. Let me show you the portal first."*
- Load `/` and pause 1–2 seconds as the cream facade splits open to reveal the street.
- Scroll slowly down from daylight to neon night until the **`EDUPAY LEADFLOW`** stone ledge rises in.
- Click **`Open Command Center →`** (or the **`login`** pill in the top bar).

## 2. Safe Login (20 sec) — Login Page (`/login`)
- Show the protected session login (`admin` / `password`, `HttpOnly` HMAC-signed cookie).
- Click **Auto-fill** → **Enter Command Center**.
- Mention: *"Unauthenticated visitors can't access `/dashboard` — safe for sharing with leadership."*

## 3. Command Center KPIs & Demo Safety (45 sec) — `/dashboard`
- Point at the **Safe Demo Mode** green pill in the top bar: *"During today's walkthrough, Safe Demo Mode guarantees zero accidental emails go out to real principals."*
- Point at the **5 live KPIs**: Total Leads, Drafts Ready, Emails Sent, Demos Scheduled, Direct vs. Dept Emails.
- Mention the **Google Sheets Banner**: *"In production, all 20 columns (`A–T`) sync live with your `Leads_Pipeline` Google Sheet via Service Account — click **Sync Now** anytime."*

## 4. Pipeline Workspace: Table + Kanban (90 sec)
- Filter by **`Segment`** (e.g., `Private University` or `K-12 School`) and **`Priority: High`**.
- Change one row's **Status** dropdown inline (`Draft Ready → Replied`) to show instant optimistic UI + live Sheet row sync.
- Toggle to **Kanban** view and drag a card from **`Draft Ready`** to **`Demo Scheduled`**.
- Mention mobile readiness: *"On phones, the table automatically turns into single-column cards with large touch targets — zero horizontal scroll."*

## 5. Psychological Outreach Drawer (90 sec)
- Click **`Greenwood High International School`** (`ED-001`) to open the slide-over drawer.
- Highlight:
  1. Verified contact & clickable **`Website`** + **`Source_URL`** provenance.
  2. **`Fee_Complexity_Hook`** (tuition, transport, boarding split settlements).
  3. **`Psychology_Angle`** badge (`Loss Aversion`).
- Edit a word in the subject line → click **Save Edits to Sheet**.
- Click **Simulate Send (Safe Demo)** (or show **Open Gmail Compose** / `mailto:`).
- Show **Mark Replied**, **Schedule Demo** date picker, and **Demo & Call Notes** (`Demo_Notes`).

## 6. Bulk Outreach Queue (30 sec)
- Switch back to **Table**, check 2 `Draft Ready` rows, and highlight the **rate-limited bulk queue** (`1.5s/email` spacing configurable in **Settings**).

## 7. Analytics & "How It Works" (90 sec)
- Open **Analytics** tab: show Reply Rate, Lead → Demo Conversion, Segment bar chart, and Pipeline Conversion Stages.
- Open **How It Works** tab (this directly answers *"explain with the steps and approach"*):
  1. **AI Lead Discovery & Verification** (public web + official websites, `Source_URL` provenance)
  2. **Psychological Copywriting Engine** (fee-complexity hooks + psychology angles)
  3. **Google Sheets Live Lead Base** (exact 20-column `Leads_Pipeline` tab — zero DB cost)
  4. **EduPay LeadFlow Web App Actions** (Table, Kanban, Safe Demo / Live SMTP / Gmail API)

## 8. Close & Next Steps (30 sec)
> *"For your leadership demo after Jan 2nd, we only need to plug your real Bengaluru leads into the Google Sheet (`Leads_Pipeline`) and drop in the Service Account keys in `.env.local` — zero code changes required."*
