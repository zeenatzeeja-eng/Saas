"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { register } from "./authApi";
import { useAuth } from "./useAuth";
import { AuthLayout } from "./AuthLayout";
import { Alert, Button, Field, Input } from "@/components/ui";


export function SignupForm() {
	const router = useRouter();
	const { refresh } = useAuth();

	const [name, setName] = useState("");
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
			await register({ name: name.trim(), email: email.trim(), password });
			await refresh(); // AuthProvider ko batao ke ab login hai
			router.push("/onboarding");
		} catch (err) {
			// err.status hai to server ne jawab diya, nahi to server tak pahunche hi nahi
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
			title="Create your account"
			subtitle="Start your beauty and skincare store in minutes. Free to begin."
			footer={
				<>
					Already have an account?{" "}
					<Link href="/login" className="font-medium text-brand-700 hover:underline">
						Log in
					</Link>
				</>
			}
		>
			<form onSubmit={handleSubmit} className="space-y-5">
				<fieldset disabled={submitting} className="space-y-4">
					<Field label="Full name" htmlFor="name">
						<Input
							id="name"
							type="text"
							autoComplete="name"
							required
							minLength={2}
							maxLength={80}
							value={name}
							onChange={(e) => setName(e.target.value)}
						/>
					</Field>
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
					<Field label="Password" htmlFor="password" hint="At least 8 characters.">
						<Input
							id="password"
							type="password"
							autoComplete="new-password"
							required
							minLength={8}
							maxLength={72}
							value={password}
							onChange={(e) => setPassword(e.target.value)}
						/>
					</Field>
				</fieldset>

				<Alert tone="error">{error}</Alert>

				<Button type="submit" size="lg" className="w-full" loading={submitting}>
					{submitting ? "Creating account..." : "Create account"}
				</Button>
			</form>
		</AuthLayout>
	);
}
