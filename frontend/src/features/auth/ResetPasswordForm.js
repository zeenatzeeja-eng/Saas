"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Alert, Button, Field, Input } from "@/components/ui";
import { AuthLayout } from "./AuthLayout";
import { resetPassword } from "./authApi";

export function ResetPasswordForm() {
	const token = useSearchParams().get("token") ?? "";
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [done, setDone] = useState(false);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	async function handleSubmit(e) {
		e.preventDefault();
		if (password !== confirm) return setError("The two passwords do not match");
		setBusy(true);
		setError("");
		try {
			await resetPassword(token, password);
			setDone(true);
		} catch (err) {
			setError(err.status ? err.message : "Could not reach the server. Please try again.");
		} finally {
			setBusy(false);
		}
	}

	if (!token) {
		return (
			<AuthLayout title="Link not valid" subtitle="This reset link is missing its code.">
				<Button href="/forgot-password" className="w-full" size="lg">Request a new link</Button>
			</AuthLayout>
		);
	}

	return (
		<AuthLayout title={done ? "Password changed" : "Choose a new password"} subtitle={done ? "You can now log in with your new password." : "Use at least 8 characters."}>
			{done ? (
				<Button href="/login" size="lg" className="w-full">Log in</Button>
			) : (
				<form onSubmit={handleSubmit} className="space-y-5">
					<Field label="New password" htmlFor="password">
						<Input id="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
					</Field>
					<Field label="Confirm new password" htmlFor="confirm">
						<Input id="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
					</Field>
					{error && (
					<Alert tone="error">
						{error}
						{error.includes("expired") && (
							<>
								{" "}
								<Link href="/forgot-password" className="font-medium underline">Request a new link</Link>
							</>
						)}
					</Alert>
					)}
					<Button type="submit" size="lg" className="w-full" loading={busy}>
						Save new password
					</Button>
				</form>
			)}
		</AuthLayout>
	);
}
