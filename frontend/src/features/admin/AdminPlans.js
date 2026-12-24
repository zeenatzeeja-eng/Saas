"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Card, Field, Input, LoadingBlock, PageHeader } from "@/components/ui";
import { listPlans, updatePlan } from "./adminApi";

function PlanCard({ plan, onSaved }) {
	const [name, setName] = useState(plan.name);
	const [max, setMax] = useState(String(plan.maxProducts));
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	async function save(e) {
		e.preventDefault();
		setBusy(true);
		setError("");
		try {
			await updatePlan(plan.key, { name, maxProducts: Number(max) });
			onSaved(`${name} plan saved`);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}
	return (
		<Card className="p-5">
			<form onSubmit={save} className="space-y-4">
				<div className="flex items-center justify-between">
					<p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">{plan.key}</p>
					<p className="text-xs text-zinc-500">{plan.stores} stores</p>
				</div>
				<Field label="Plan name" htmlFor={`n-${plan.key}`}>
					<Input id={`n-${plan.key}`} value={name} onChange={(e) => setName(e.target.value)} />
				</Field>
				<Field label="Product limit" htmlFor={`m-${plan.key}`} hint="Applies immediately to every store on this plan.">
					<Input id={`m-${plan.key}`} type="number" min={0} value={max} onChange={(e) => setMax(e.target.value)} />
				</Field>
				<Alert tone="error">{error}</Alert>
				<Button type="submit" size="sm" loading={busy}>Save plan</Button>
			</form>
		</Card>
	);
}

export function AdminPlans() {
	const [plans, setPlans] = useState(null);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	useEffect(() => {
		listPlans().then((d) => setPlans(d.plans)).catch((err) => setError(err.message));
	}, []);
	return (
		<div className="space-y-5">
			<PageHeader title="Plans" description="Product limits for each plan. Move a store to another plan from the Stores page." />
			<Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert>
			<Alert tone="error">{error}</Alert>
			{!plans && !error && <LoadingBlock />}
			{plans && plans.length < 2 && (
				<Alert tone="info">Only one plan exists. Run <code>npm run seed:plans</code> in the backend to add the Pro plan.</Alert>
			)}
			{plans && (
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{plans.map((p) => <PlanCard key={p.key} plan={p} onSaved={setNotice} />)}
				</div>
			)}
		</div>
	);
}
