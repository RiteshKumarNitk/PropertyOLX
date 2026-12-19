// Transactional email through Resend's HTTP API (https://resend.com). Set RESEND_API_KEY and EMAIL_FROM,
// for example EMAIL_FROM="Nivara <no-reply@your-domain>", using a sender domain verified in Resend.

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Local development and the demo have no mail service; they print the message to the server log instead. */
const logsInstead = () => !emailConfigured() && (process.env.NODE_ENV !== "production" || process.env.NIVARA_ENV === "demo");

export async function sendEmail(to: string, subject: string, text: string, html: string) {
  if (logsInstead()) { console.info(`[email to ${to}] ${subject}\n${text}`); return; }
  if (!emailConfigured()) throw new Error("Email delivery is not configured (RESEND_API_KEY, EMAIL_FROM).");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text, html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Email delivery failed with HTTP ${response.status}.`);
}

const escape = (v: string) => v.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function resetPasswordEmail(name: string, url: string) {
  const text = `Hi ${name},\n\nWe received a request to reset your Nivara password. Open this link within one hour to choose a new one:\n${url}\n\nIf you didn't ask for this, you can ignore this email; your password stays the same.\n\nNivara`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#16222e;max-width:520px">
<p>Hi ${escape(name)},</p><p>We received a request to reset your Nivara password. Use the button within one hour to choose a new one.</p>
<p><a href="${escape(url)}" style="display:inline-block;background:#153d60;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600">Reset password</a></p>
<p style="color:#5f6d7a;font-size:13px">If you didn't ask for this, you can ignore this email; your password stays the same.</p></div>`;
  return { subject: "Reset your Nivara password", text, html };
}
