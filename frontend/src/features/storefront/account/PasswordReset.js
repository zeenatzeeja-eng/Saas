"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { forgotPassword, resetPassword } from "./accountApi";
import { inputClass } from "./AuthForm";
import { sf } from "../sfClasses";

function Box({ title, subtitle, children }) {
	return (
		<div className="mx-auto max-w-sm py-8">
			<h1 className={`${sf.heading} text-center text-3xl font-semibold`}>{title}</h1>
			{subtitle && <p className={`mt-2 text-center text-sm ${sf.muted}`}>{subtitle}</p>}
			<div className="mt-8">{children}</div>
		</div>
	);
}

const ErrorText = ({ children }) =>
	children ? <p role="alert" className="rounded-[var(--sf-radius)] bg-red-50 px-3 py-2 text-sm text-red-700">{children}</p> : null;

export function StoreForgotPassword({ slug }) {
	const [email, setEmail] = useState("");
	const [sent, setSent] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	async function submit(e) {
		e.preventDefault();
		setBusy(true);
		setError("");
		try {
			setSent((await forgotPassword(slug, email.trim())).message);
		} catch (err) {
			setError(err.status ? err.message : "Could not reach the store. Please try again.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<Box title="Forgot password?" subtitle="We will email you a link to choose a new one.">
			{sent ? (
				<div className="space-y-4 text-center">
					<p role="status" className="rounded-[var(--sf-radius)] bg-[var(--sf-surface)] px-4 py-3 text-sm">{sent}</p>
					<p className={`text-sm ${sf.muted}`}>Check your inbox and spam folder. The link expires in 30 minutes.</p>
				</div>
			) : (
				<form onSubmit={submit} className="space-y-4">
					<div className="space-y-1.5">
						<label htmlFor="fp-email" className="block text-sm font-medium">Email</label>
						<input id="fp-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
					</div>
					<ErrorText>{error}</ErrorText>
					<button type="submit" disabled={busy} className={`${sf.button} w-full py-3.5`}>
						{busy ? "Sending..." : "Send reset link"}
					</button>
				</form>
			)}
			<p className={`mt-6 text-center text-sm ${sf.muted}`}>
				<Link href={`/${slug}/account/login`} className="underline underline-offset-4">Back to log in</Link>
			</p>
		</Box>
	);
}

export function StoreResetPassword({ slug }) {
	const token = useSearchParams().get("token") ?? "";
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [done, setDone] = useState(false);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	async function submit(e) {
		e.preventDefault();
		if (password !== confirm) return setError("The two passwords do not match");
		setBusy(true);
		setError("");
		try {
			await resetPassword(slug, token, password);
			setDone(true);
		} catch (err) {
			setError(err.status ? err.message : "Could not reach the store. Please try again.");
		} finally {
			setBusy(false);
		}
	}

	if (done || !token) {
		return (
			<Box
				title={done ? "Password changed" : "Link not valid"}
				subtitle={done ? "You can now log in with your new password." : "This reset link is missing its code."}
			>
				<Link href={done ? `/${slug}/account/login` : `/${slug}/account/forgot-password`} className={`${sf.button} w-full py-3.5`}>
					{done ? "Log in" : "Request a new link"}
				</Link>
			</Box>
		);
	}

	return (
		<Box title="Choose a new password" subtitle="Use at least 8 characters.">
			<form onSubmit={submit} className="space-y-4">
				<div className="space-y-1.5">
					<label htmlFor="rp-pass" className="block text-sm font-medium">New password</label>
					<input id="rp-pass" type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
				</div>
				<div className="space-y-1.5">
					<label htmlFor="rp-confirm" className="block text-sm font-medium">Confirm new password</label>
					<input id="rp-confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
				</div>
				<ErrorText>{error}</ErrorText>
				{error.includes("expired") && (
					<Link href={`/${slug}/account/forgot-password`} className="block text-center text-sm underline underline-offset-4">
						Request a new link
					</Link>
				)}
				<button type="submit" disabled={busy} className={`${sf.button} w-full py-3.5`}>
					{busy ? "Saving..." : "Save new password"}
				</button>
			</form>
		</Box>
	);
}
