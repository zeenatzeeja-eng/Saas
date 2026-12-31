"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Card, Checkbox, Field, Input, LoadingBlock, PageHeader, Switch } from "@/components/ui";
import { FEATURE_INFO, LIMIT_INFO } from "@/features/billing/planInfo";
import { listPlans, updatePlan } from "./adminApi";

// Form state uses strings for inputs; prices are typed in Rupees and saved in paisa.
function toForm(plan) {
	return {
		name: plan.name,
		price: String(plan.priceMonthly / 100),
		trialDays: String(plan.trialDays),
		limits: Object.fromEntries(LIMIT_INFO.map((l) => [l.key, plan.limits[l.key] === null ? "" : String(plan.limits[l.key])])),
		unlimited: plan.limits.maxProducts === null,
		features: { ...plan.features },
	};
}

function toBody(form) {
	return {
		name: form.name,
		priceMonthly: Math.round(Number(form.price) * 100),
		trialDays: Number(form.trialDays),
		limits: Object.fromEntries(
			LIMIT_INFO.map((l) => [l.key, l.canBeUnlimited && form.unlimited ? null : Number(form.limits[l.key])]),
		),
		features: form.features,
	};
}

function PlanCard({ plan, onSaved }) {
	const [form, setForm] = useState(() => toForm(plan));
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const id = (field) => `${plan.key}-${field}`;
	const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
	const setLimit = (key) => (e) => setForm((f) => ({ ...f, limits: { ...f.limits, [key]: e.target.value } }));
	const setFeature = (key) => (on) => setForm((f) => ({ ...f, features: { ...f.features, [key]: on } }));

	async function save(e) {
		e.preventDefault();
		setBusy(true);
		setError("");
		try {
			const { plan: saved } = await updatePlan(plan.key, toBody(form));
			setForm(toForm(saved));
			onSaved(`${saved.name} plan saved`);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}

	return (
		<Card className="p-5">
			<form onSubmit={save} className="space-y-5">
				<div className="flex items-center justify-between">
					<p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{plan.key}</p>
					<p className="text-xs text-zinc-500">{plan.stores} stores</p>
				</div>

				<div className="space-y-4">
					<Field label="Plan name" htmlFor={id("name")}>
						<Input id={id("name")} value={form.name} onChange={set("name")} />
					</Field>
					<div className="grid grid-cols-2 gap-3">
						<Field label="Price (Rs / month)" htmlFor={id("price")}>
							<Input id={id("price")} type="number" min={0} step="1" value={form.price} onChange={set("price")} />
						</Field>
						<Field label="Free trial (days)" htmlFor={id("trial")}>
							<Input id={id("trial")} type="number" min={0} max={90} value={form.trialDays} onChange={set("trialDays")} />
						</Field>
					</div>
				</div>

				<div className="space-y-3 border-t border-zinc-100 pt-4">
					<p className="text-sm font-semibold text-zinc-900">Limits</p>
					{LIMIT_INFO.map((l) => (
						<Field key={l.key} label={l.label} htmlFor={id(l.key)} hint={l.later ? "Used from a later phase." : undefined}>
							<Input
								id={id(l.key)}
								type="number"
								min={0}
								value={l.canBeUnlimited && form.unlimited ? "" : form.limits[l.key]}
								placeholder={l.canBeUnlimited && form.unlimited ? "Unlimited" : ""}
								disabled={l.canBeUnlimited && form.unlimited}
								onChange={setLimit(l.key)}
							/>
							{l.canBeUnlimited && (
								<Checkbox
									label="Unlimited"
									checked={form.unlimited}
									onChange={(e) => setForm((f) => ({ ...f, unlimited: e.target.checked }))}
								/>
							)}
						</Field>
					))}
				</div>

				<div className="space-y-3 border-t border-zinc-100 pt-4">
					<p className="text-sm font-semibold text-zinc-900">Features</p>
					{FEATURE_INFO.map((f) => (
						<Switch
							key={f.key}
							label={f.label}
							description={f.later ? "Built in a later phase" : undefined}
							checked={form.features[f.key]}
							onChange={setFeature(f.key)}
						/>
					))}
				</div>

				<Alert tone="error">{error}</Alert>
				<Button type="submit" size="sm" loading={busy}>
					Save plan
				</Button>
			</form>
		</Card>
	);
}

export function AdminPlans() {
	const [plans, setPlans] = useState(null);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	useEffect(() => {
		listPlans()
			.then((d) => setPlans(d.plans))
			.catch((err) => setError(err.message));
	}, []);
	return (
		<div className="space-y-5">
			<PageHeader
				title="Plans"
				description="Prices, limits and features for each plan. Changes apply at once to every store on the plan. Move a store to another plan from the Stores page."
			/>
			<Alert tone="success" onDismiss={() => setNotice("")}>
				{notice}
			</Alert>
			<Alert tone="error">{error}</Alert>
			{!plans && !error && <LoadingBlock />}
			{plans && plans.length < 3 && (
				<Alert tone="info">
					Some plans are missing. Restart the backend (or run <code>npm run seed:plans</code>) to add Free, Pro and Business.
				</Alert>
			)}
			{plans && (
				<div className="grid items-start gap-4 lg:grid-cols-3">
					{plans.map((p) => (
						<PlanCard key={p.key} plan={p} onSaved={setNotice} />
					))}
				</div>
			)}
		</div>
	);
}
