"use client";

import { useEffect, useState } from "react";
import { Alert, Card, LoadingBlock, PageHeader } from "@/components/ui";
import { formatRs } from "@/features/products/productStatus";
import { getStats } from "./adminApi";

function Stat({ label, value, hint }) {
	return (
		<Card className="p-5">
			<p className="text-sm text-zinc-500">{label}</p>
			<p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">{value}</p>
			{hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
		</Card>
	);
}

export function AdminOverview() {
	const [stats, setStats] = useState(null);
	const [error, setError] = useState("");
	useEffect(() => {
		getStats()
			.then((d) => setStats(d.stats))
			.catch((err) => setError(err.message));
	}, []);
	return (
		<div>
			<PageHeader title="Platform overview" description="All stores on the platform at a glance." />
			<Alert tone="error">{error}</Alert>
			{!stats && !error && <LoadingBlock />}
			{stats && (
				<div className="space-y-4">
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
						<Stat label="Stores" value={stats.stores} hint={`${stats.activeStores} active · ${stats.suspendedStores} suspended`} />
						<Stat label="Sellers" value={stats.sellers} />
						<Stat label="Shopper accounts" value={stats.customers} />
						<Stat label="Products listed" value={stats.products} />
					</div>
					<div className="grid gap-4 sm:grid-cols-2">
						<Stat label="Sales on the platform (all time)" value={formatRs(stats.gmv)} hint={`${stats.orders} orders, cancelled excluded`} />
						<Stat label="Last 30 days" value={formatRs(stats.last30Days.gmv)} hint={`${stats.last30Days.orders} orders`} />
					</div>
				</div>
			)}
		</div>
	);
}
