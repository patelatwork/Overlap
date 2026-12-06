import nodemailer from "nodemailer";
import { startups } from "@/lib/data";

/**
 * Sandbox send. The brief forbids emailing real founders, and a public deploy must not become a spam relay, so:
 *  - SMTP is only used when SMTP_USER / SMTP_PASS are set (e.g. a Gmail App Password), and
 *  - it only delivers to addresses in SEND_ALLOWLIST (the owner's own inbox), never to a founder domain.
 * Everyone else gets "open in Gmail" / mailto, addressed to themselves.
 */
const founderDomains = new Set(startups.map((s) => s.domain.toLowerCase()));

export async function GET() {
  return Response.json({ smtp: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS) });
}

export async function POST(req: Request) {
  const { to, subject, body, founderName, company } = await req.json();
  const addr = String(to ?? "").trim().toLowerCase();
  const allow = (process.env.SEND_ALLOWLIST ?? process.env.SMTP_USER ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS)
    return Response.json({ error: "SMTP not configured on this deployment", fallback: true }, { status: 501 });
  if (founderDomains.has(addr.split("@")[1] ?? ""))
    return Response.json({ error: "Blocked: sandbox mode never emails founders" }, { status: 403 });
  if (!allow.includes(addr))
    return Response.json({ error: "Sandbox: this deployment only sends to its owner's inbox", fallback: true }, { status: 403 });

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const info = await transporter.sendMail({
    from: `"Overlap sandbox" <${process.env.SMTP_USER}>`,
    to: addr,
    subject: `[TEST → ${founderName ?? "founder"} @ ${company ?? ""}] ${String(subject).slice(0, 150)}`,
    text: `${String(body).slice(0, 5000)}\n\n—\nSent from Overlap in sandbox mode. In production this would go to ${founderName} at ${company}.`,
  });
  return Response.json({ ok: true, id: info.messageId });
}
