import { google } from "googleapis";
import nodemailer from "nodemailer";

export interface EmailConfigStatus {
  configured: boolean;
  provider: "smtp" | "gmail_oauth" | "none";
}

export function getEmailConfigStatus(): EmailConfigStatus {
  const providerPref = (process.env.EMAIL_PROVIDER || "smtp").toLowerCase();
  const smtpReady = Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );
  const gmailReady = Boolean(
    process.env.GMAIL_OAUTH_CLIENT_ID &&
      process.env.GMAIL_OAUTH_CLIENT_SECRET &&
      process.env.GMAIL_OAUTH_REFRESH_TOKEN
  );

  if (providerPref === "gmail_oauth" && gmailReady) {
    return { configured: true, provider: "gmail_oauth" };
  }
  if (smtpReady) {
    return { configured: true, provider: "smtp" };
  }
  if (gmailReady) {
    return { configured: true, provider: "gmail_oauth" };
  }
  return { configured: false, provider: "none" };
}

export async function sendLiveEmail(params: {
  to: string;
  subject: string;
  body: string;
}): Promise<{ messageId: string; provider: "smtp" | "gmail_oauth" }> {
  const status = getEmailConfigStatus();
  if (!status.configured || status.provider === "none") {
    throw new Error(
      "Live email sending is not configured. Add SMTP_* or GMAIL_OAUTH_* credentials in .env.local, or use Safe Demo / Gmail Compose Mode."
    );
  }

  if (status.provider === "gmail_oauth") {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GMAIL_OAUTH_CLIENT_ID,
      process.env.GMAIL_OAUTH_CLIENT_SECRET
    );
    oauth2Client.setCredentials({
      refresh_token: process.env.GMAIL_OAUTH_REFRESH_TOKEN,
    });
    const gmail = google.gmail({ version: "v1", auth: oauth2Client });
    const fromEmail = process.env.GMAIL_SENDER_EMAIL || "me";
    const rawLines = [
      `From: ${fromEmail}`,
      `To: ${params.to}`,
      `Subject: ${params.subject}`,
      "MIME-Version: 1.0",
      'Content-Type: text/plain; charset="UTF-8"',
      "",
      params.body,
    ];
    const encoded = Buffer.from(rawLines.join("\r\n"))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const sent = await gmail.users.messages.send({
      userId: "me",
      requestBody: { raw: encoded },
    });
    return {
      messageId: sent.data.id || `gmail_${Date.now()}`,
      provider: "gmail_oauth",
    };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || "false") === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const fromName = process.env.SMTP_FROM_NAME || "EduPay Partnerships";
  const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;

  const info = await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to: params.to,
    subject: params.subject,
    text: params.body,
  });

  return {
    messageId: info.messageId || `smtp_${Date.now()}`,
    provider: "smtp",
  };
}
