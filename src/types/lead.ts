export const SHEET_COLUMNS = [
  "Lead_ID",
  "Institution_Name",
  "Segment",
  "Bengaluru_Location",
  "Website",
  "Decision_Maker",
  "Role_Title",
  "Contact_Email",
  "Email_Type",
  "Contact_Phone",
  "Fee_Complexity_Hook",
  "Psychology_Angle",
  "Email_Subject",
  "Email_Draft_Body",
  "Pipeline_Status",
  "Priority",
  "Next_Action_Date",
  "Last_Updated",
  "Demo_Notes",
  "Source_URL",
] as const;

export type Segment = "K-12 School" | "College" | "Private University";
export type EmailType = "Direct" | "Official Dept";
export type Priority = "High" | "Medium" | "Low";
export type PipelineStatus =
  | "New Lead"
  | "Draft Ready"
  | "Email Sent"
  | "Replied"
  | "Demo Scheduled"
  | "Negotiation"
  | "Won"
  | "Lost";

export const SEGMENTS: Segment[] = ["K-12 School", "College", "Private University"];
export const EMAIL_TYPES: EmailType[] = ["Direct", "Official Dept"];
export const PRIORITIES: Priority[] = ["High", "Medium", "Low"];
export const PIPELINE_STATUSES: PipelineStatus[] = [
  "New Lead",
  "Draft Ready",
  "Email Sent",
  "Replied",
  "Demo Scheduled",
  "Negotiation",
  "Won",
  "Lost",
];

export interface Lead {
  Lead_ID: string;
  Institution_Name: string;
  Segment: Segment;
  Bengaluru_Location: string;
  Website: string;
  Decision_Maker: string;
  Role_Title: string;
  Contact_Email: string;
  Email_Type: EmailType;
  Contact_Phone: string;
  Fee_Complexity_Hook: string;
  Psychology_Angle: string;
  Email_Subject: string;
  Email_Draft_Body: string;
  Pipeline_Status: PipelineStatus;
  Priority: Priority;
  Next_Action_Date: string; // YYYY-MM-DD
  Last_Updated: string; // YYYY-MM-DD
  Demo_Notes: string;
  Source_URL: string;
}

export interface LeadsApiResponse {
  leads: Lead[];
  mode: "google_sheets" | "demo";
  spreadsheetId?: string;
  tabName: string;
  lastSyncedAt: string;
  warning?: string;
}

export interface StatsApiResponse {
  mode: "google_sheets" | "demo";
  emailConfigured: boolean;
  emailProvider: "smtp" | "gmail_oauth" | "none";
  spreadsheetId?: string;
  tabName: string;
  totalLeads: number;
  draftsReady: number;
  emailsSent: number;
  demosScheduled: number;
  repliedCount: number;
  wonCount: number;
  directEmails: number;
  deptEmails: number;
  bySegment: Array<{ segment: Segment; count: number; highPriority: number }>;
  byStatus: Array<{ status: PipelineStatus; count: number }>;
  lastSyncedAt: string;
  warning?: string;
}
