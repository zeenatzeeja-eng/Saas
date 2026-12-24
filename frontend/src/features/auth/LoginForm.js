"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { login } from "./authApi";
import { useAuth } from "./useAuth";
import { AuthLayout } from "./AuthLayout";
import { Alert, Button, Field, Input } from "@/components/ui";


export function LoginForm() {
	const router = useRouter();
	const { refresh } = useAuth();

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [submitting, setSubmitting] = useState(false);

	async function handleSubmit(e) {
		e.preventDefault();
		if (submitting) return; // double-click guard
		setError("");
		setSubmitting(true);

		try {
			await login({ email: email.trim(), password });
			await refresh(); // AuthProvider ko batao ke ab login hai
			// Seller ka store nahi hua to guard khud /onboarding par bhej dega.
			router.push("/dashboard");
		} catch (err) {
			setError(
				err.status
					? err.message
					: "Could not reach the server. Please try again.",
			);
		} finally {
			setSubmitting(false);
		}
	}

	return (
		<AuthLayout
			title="Welcome back"
			subtitle="Log in to manage your store."
			footer={
				<>
					New here?{" "}
					<Link href="/signup" className="font-medium text-brand-700 hover:underline">
						Create an account
					</Link>
				</>
			}
		>
			<form onSubmit={handleSubmit} className="space-y-5">
				<fieldset disabled={submitting} className="space-y-4">
					<Field label="Email" htmlFor="email">
						<Input
							id="email"
							type="email"
							autoComplete="email"
							required
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							placeholder="you@example.com"
						/>
					</Field>
					<div className="-mb-3 flex justify-end">
						<Link href="/forgot-password" className="text-xs font-medium text-brand-700 hover:underline">
							Forgot password?
						</Link>
					</div>
					<Field label="Password" htmlFor="password">
						<Input
							id="password"
							type="password"
							autoComplete="current-password"
							required
							value={password}
							onChange={(e) => setPassword(e.target.value)}
						/>
					</Field>
				</fieldset>

				<Alert tone="error">{error}</Alert>

				<Button type="submit" size="lg" className="w-full" loading={submitting}>
					{submitting ? "Logging in..." : "Log in"}
				</Button>
			</form>
		</AuthLayout>
	);
}
