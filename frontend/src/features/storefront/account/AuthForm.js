"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCustomer } from "./CustomerProvider";
import { sf } from "../sfClasses";

export const inputClass =
	"w-full rounded-[var(--sf-btn-radius)] border border-[var(--sf-border)] bg-[var(--sf-bg)] px-4 py-3 text-sm outline-none focus:border-[var(--sf-primary)] focus:ring-2 focus:ring-[var(--sf-primary)]/20";

// Shopper login or sign-up. ?next= sends them back where they came from (e.g. checkout).
export function AuthForm({ slug, mode }) {
	const router = useRouter();
	const params = useSearchParams();
	const next = params.get("next");
	const back = next && next.startsWith(`/${slug}/`) ? next : `/${slug}/account`;
	const { login, register } = useCustomer();
	const isRegister = mode === "register";
	const [form, setForm] = useState({ name: "", email: "", password: "" });
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

	async function handleSubmit(e) {
		e.preventDefault();
		if (busy) return;
		setBusy(true);
		setError("");
		try {
			if (isRegister) await register(form);
			else await login({ email: form.email, password: form.password });
			router.replace(back);
		} catch (err) {
			setError(err.status ? err.message : "Could not reach the store. Please try again.");
			setBusy(false);
		}
	}

	const other = isRegister
		? { text: "Already have an account?", link: "Log in", href: `/${slug}/account/login` }
		: { text: "New here?", link: "Create an account", href: `/${slug}/account/register` };

	return (
		<div className="mx-auto max-w-sm py-8">
			<h1 className={`${sf.heading} text-center text-3xl font-semibold`}>
				{isRegister ? "Create account" : "Log in"}
			</h1>
			<p className={`mt-2 text-center text-sm ${sf.muted}`}>
				{isRegister ? "Track your orders and check out faster." : "Welcome back. Log in to see your orders."}
			</p>
			<form onSubmit={handleSubmit} className="mt-8 space-y-4">
				{isRegister && (
					<div className="space-y-1.5">
						<label htmlFor="acc-name" className="block text-sm font-medium">Full name</label>
						<input id="acc-name" required minLength={2} maxLength={80} autoComplete="name" value={form.name} onChange={set("name")} className={inputClass} />
					</div>
				)}
				<div className="space-y-1.5">
					<label htmlFor="acc-email" className="block text-sm font-medium">Email</label>
					<input id="acc-email" type="email" required autoComplete="email" value={form.email} onChange={set("email")} className={inputClass} />
				</div>
				<div className="space-y-1.5">
					<label htmlFor="acc-password" className="block text-sm font-medium">Password</label>
					<input
						id="acc-password"
						type="password"
						required
						minLength={isRegister ? 8 : 1}
						maxLength={72}
						autoComplete={isRegister ? "new-password" : "current-password"}
						value={form.password}
						onChange={set("password")}
						className={inputClass}
					/>
					{isRegister && <p className={`text-xs ${sf.muted}`}>At least 8 characters.</p>}
					{!isRegister && (
						<p className="text-right text-xs">
							<Link href={`/${slug}/account/forgot-password`} className={`${sf.muted} underline underline-offset-4`}>
								Forgot password?
							</Link>
						</p>
					)}
				</div>
				{error && <p role="alert" className="rounded-[var(--sf-radius)] bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
				<button type="submit" disabled={busy} className={`${sf.button} w-full py-3.5`}>
					{busy ? "Please wait..." : isRegister ? "Create account" : "Log in"}
				</button>
			</form>
			<p className={`mt-6 text-center text-sm ${sf.muted}`}>
				{other.text}{" "}
				<Link href={`${other.href}${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-[var(--sf-text)] underline underline-offset-4">
					{other.link}
				</Link>
			</p>
		</div>
	);
}
