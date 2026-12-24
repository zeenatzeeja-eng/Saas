"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, Button, Field, Input } from "@/components/ui";
import { AuthLayout } from "./AuthLayout";
import { forgotPassword } from "./authApi";

export function ForgotPasswordForm() {
	const [email, setEmail] = useState("");
	const [sent, setSent] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	async function handleSubmit(e) {
		e.preventDefault();
		setBusy(true);
		setError("");
		try {
			const d = await forgotPassword(email.trim());
			setSent(d.message);
		} catch (err) {
			setError(err.status ? err.message : "Could not reach the server. Please try again.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<AuthLayout
			title="Forgot your password?"
			subtitle="Enter your email and we will send you a link to choose a new one."
			footer={
				<Link href="/login" className="font-medium text-brand-700 hover:underline">
					← Back to log in
				</Link>
			}
		>
			{sent ? (
				<div className="space-y-4">
					<Alert tone="success">{sent}</Alert>
					<p className="text-sm text-zinc-500">
						Check your inbox and spam folder. The link expires in 30 minutes.
					</p>
					<Button variant="secondary" onClick={() => setSent("")}>
						Send again
					</Button>
				</div>
			) : (
				<form onSubmit={handleSubmit} className="space-y-5">
					<Field label="Email" htmlFor="email">
						<Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
					</Field>
					<Alert tone="error">{error}</Alert>
					<Button type="submit" size="lg" className="w-full" loading={busy}>
						Send reset link
					</Button>
				</form>
			)}
		</AuthLayout>
	);
}
