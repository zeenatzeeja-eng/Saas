"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createStore } from "./storeApi";
import { useAuth } from "@/features/auth/useAuth";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { Alert, Button, Field, Input } from "@/components/ui";
import { NameIdeas } from "./NameIdeas";

export function OnboardingForm() {
	const router = useRouter();
	const { refresh } = useAuth();

	const [name, setName] = useState("");
	const [error, setError] = useState("");
	const [submitting, setSubmitting] = useState(false);

	async function handleSubmit(e) {
		e.preventDefault();
		if (submitting) return; // double-click guard
		setError("");
		setSubmitting(true);

		try {
			await createStore({ name: name.trim() });
			await refresh(); // ab user ka storeId set hai, state taaza karo
			router.push("/dashboard");
		} catch (err) {
			if (err.status === 409) {
				// Store pehle se hai (jaise doosre tab mein ban gaya). State theek karo,
				// guard khud dashboard par bhej dega.
				await refresh();
			}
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
			title="Name your store"
			subtitle="This is the name your customers will see. You can add products right after."
		>
			<form onSubmit={handleSubmit} className="space-y-5">
				<Field label="Store name" htmlFor="store-name" hint="Your store link is made from this name.">
					<Input
						id="store-name"
						type="text"
						required
						minLength={2}
						maxLength={80}
						value={name}
						onChange={(e) => setName(e.target.value)}
						disabled={submitting}
						placeholder="Glow Skin"
					/>
				</Field>

				<NameIdeas chosen={name} onPick={setName} />

				<Alert tone="error">{error}</Alert>

				<Button type="submit" size="lg" className="w-full" loading={submitting}>
					{submitting ? "Creating store..." : "Create store"}
				</Button>
			</form>
		</AuthLayout>
	);
}
