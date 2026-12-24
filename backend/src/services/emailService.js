import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

// Sends one email. Order: SMTP (e.g. Gmail) if configured, else Resend's HTTP API,
// else the email is written to the server log (handy in development).
// Tests swap the sender with setEmailSender().
let sender = defaultSender;

const smtpConfigured = () => Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

let transport = null;
function smtpTransport() {
	if (!transport) {
		transport = nodemailer.createTransport({
			host: env.SMTP_HOST,
			port: env.SMTP_PORT,
			secure: env.SMTP_PORT === 465, // 465 = SSL, 587 = STARTTLS
			// Gmail App Passwords are shown with spaces; the spaces are not part of it.
			auth: { user: env.SMTP_USER, pass: env.SMTP_PASS.replace(/\s+/g, "") },
		});
	}
	return transport;
}

export function emailMode() {
	if (smtpConfigured()) return "smtp";
	if (env.RESEND_API_KEY) return "resend";
	return "log";
}

export function setEmailSender(fn) {
	sender = fn ?? defaultSender;
}

async function defaultSender({ to, subject, html, text }) {
	if (smtpConfigured()) {
		// Gmail only sends "from" the logged-in account, so default the sender to it.
		const from = env.EMAIL_FROM && env.EMAIL_FROM !== "onboarding@resend.dev" ? env.EMAIL_FROM : env.SMTP_USER;
		const info = await smtpTransport().sendMail({ from, to, subject, html, text });
		logger.info({ to, messageId: info.messageId }, "email sent (smtp)");
		return;
	}
	if (!env.RESEND_API_KEY) {
		if (env.NODE_ENV === "production") {
			logger.error({ to, subject }, "email not sent: RESEND_API_KEY is missing");
		} else {
			logger.info({ to, subject, text }, "email (dev mode, not sent — set RESEND_API_KEY to send)");
		}
		return;
	}
	const res = await fetch("https://api.resend.com/emails", {
		method: "POST",
		headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
		body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, html, text }),
	});
	if (!res.ok) {
		logger.error({ status: res.status, body: await res.text().catch(() => "") }, "email send failed");
	}
}

// Never throws: a failed email must not break the request that triggered it.
export async function sendEmail(message) {
	try {
		await sender(message);
	} catch (err) {
		logger.error({ err, to: message.to }, "email send failed");
	}
}

const escape = (s) =>
	String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Simple, client-safe email layout with one button.
export function buttonEmail({ heading, intro, buttonText, url, footer }) {
	const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;padding:32px">
<tr><td>
<h1 style="margin:0 0 12px;font-size:20px">${escape(heading)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#3f3f46">${escape(intro)}</p>
<p style="margin:0 0 24px"><a href="${escape(url)}" style="display:inline-block;background:#962f6e;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;font-size:15px">${escape(buttonText)}</a></p>
<p style="margin:0;font-size:13px;line-height:1.6;color:#71717a">${escape(footer)}</p>
<p style="margin:16px 0 0;font-size:12px;color:#a1a1aa;word-break:break-all">${escape(url)}</p>
</td></tr></table></td></tr></table></body></html>`;
	const text = `${heading}\n\n${intro}\n\n${buttonText}: ${url}\n\n${footer}`;
	return { html, text };
}
