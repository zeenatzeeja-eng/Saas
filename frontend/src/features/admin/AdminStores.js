"use client";

import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, EmptyState, Input, LoadingBlock, PageHeader, Select } from "@/components/ui";
import { Pagination } from "@/features/products/Pagination";
import { useDebouncedValue } from "@/features/products/useDebouncedValue";
import { formatRs } from "@/features/products/productStatus";
import { listPlans, listStores, setStorePlan, setStoreStatus } from "./adminApi";

export function AdminStores() {
	const [query, setQuery] = useState("");
	const search = useDebouncedValue(query.trim());
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(1);
	const [data, setData] = useState(null);
	const [plans, setPlans] = useState([]);
	const [busy, setBusy] = useState("");
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [reload, setReload] = useState(0);

	useEffect(() => {
		let cancelled = false;
		listStores({ q: search, status, page })
			.then((d) => !cancelled && setData(d))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [search, status, page, reload]);

	useEffect(() => {
		listPlans().then((d) => setPlans(d.plans)).catch(() => {});
	}, []);

	async function toggle(store) {
		const next = store.status === "active" ? "suspended" : "active";
		if (next === "suspended" && !window.confirm(`Suspend "${store.name}"? The seller is locked out and the store goes offline.`)) return;
		setBusy(store.id);
		setError("");
		try {
			await setStoreStatus(store.id, next);
			setNotice(`${store.name} is now ${next}`);
			setReload((n) => n + 1);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy("");
		}
	}

	async function changePlan(store, plan) {
		setBusy(store.id);
		try {
			await setStorePlan(store.id, plan);
			setNotice(`${store.name} moved to the ${plan} plan`);
			setReload((n) => n + 1);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy("");
		}
	}

	return (
		<div className="space-y-5">
			<PageHeader title="Stores" description="Search stores, change their plan, or suspend a store that breaks the rules." />
			<Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert>
			<Alert tone="error">{error}</Alert>
			<div className="flex flex-wrap gap-3">
				<Input
					type="search"
					value={query}
					onChange={(e) => {
						setQuery(e.target.value);
						setPage(1);
					}}
					placeholder="Search store name, link or owner email..."
					className="max-w-sm"
					aria-label="Search stores"
				/>
				<Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="max-w-40" aria-label="Status">
					<option value="">All statuses</option>
					<option value="active">Active</option>
					<option value="suspended">Suspended</option>
				</Select>
			</div>
			{!data && !error && <LoadingBlock />}
			{data && (
				<Card className="overflow-x-auto">
					{data.stores.length === 0 ? (
						<EmptyState title="No stores found" />
					) : (
						<table className="w-full text-left text-sm">
							<thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
								<tr>
									<th className="px-5 py-3 font-medium">Store</th>
									<th className="px-5 py-3 font-medium">Owner</th>
									<th className="px-5 py-3 font-medium">Plan</th>
									<th className="px-5 py-3 font-medium">Products</th>
									<th className="px-5 py-3 font-medium">Sales</th>
									<th className="px-5 py-3 font-medium">Status</th>
									<th className="px-5 py-3" />
								</tr>
							</thead>
							<tbody className="divide-y divide-zinc-100">
								{data.stores.map((s) => (
									<tr key={s.id}>
										<td className="px-5 py-3">
											<a href={`/${s.slug}`} target="_blank" rel="noreferrer" className="font-medium text-zinc-900 hover:underline">{s.name}</a>
											<p className="text-xs text-zinc-500">/{s.slug}</p>
										</td>
										<td className="px-5 py-3">
											<p>{s.owner?.name}</p>
											<p className="text-xs text-zinc-500">{s.owner?.email}</p>
										</td>
										<td className="px-5 py-3">
											<Select value={s.plan?.key ?? ""} onChange={(e) => changePlan(s, e.target.value)} disabled={busy === s.id} className="h-8 w-28 text-xs" aria-label={`Plan for ${s.name}`}>
												{plans.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
											</Select>
										</td>
										<td className="px-5 py-3">{s.products}</td>
										<td className="px-5 py-3">
											{formatRs(s.gmv)}
											<p className="text-xs text-zinc-500">{s.orders} orders</p>
										</td>
										<td className="px-5 py-3">
											<Badge tone={s.status === "active" ? "success" : "danger"}>{s.status}</Badge>
										</td>
										<td className="px-5 py-3 text-right">
											<Button size="sm" variant={s.status === "active" ? "danger-outline" : "secondary"} loading={busy === s.id} onClick={() => toggle(s)}>
												{s.status === "active" ? "Suspend" : "Reactivate"}
											</Button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					)}
				</Card>
			)}
			{data && <Pagination page={page} limit={20} total={data.total} onPageChange={setPage} />}
		</div>
	);
}
