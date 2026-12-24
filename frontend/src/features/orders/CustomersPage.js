"use client";

import { useEffect, useState } from "react";
import { Alert, Card, EmptyState, Input, LoadingBlock, PageHeader } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { Pagination } from "@/features/products/Pagination";
import { useDebouncedValue } from "@/features/products/useDebouncedValue";
import { listCustomers } from "./ordersApi";
import { formatDate, formatRs } from "./orderStatus";

export function CustomersPage() {
	const [page, setPage] = useState(1);
	const [query, setQuery] = useState("");
	const search = useDebouncedValue(query.trim());
	const [data, setData] = useState(null);
	const [error, setError] = useState("");

	useEffect(() => {
		let cancelled = false;
		listCustomers({ q: search, page })
			.then((d) => !cancelled && setData(d))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [search, page]);

	return (
		<div className="space-y-5">
			<PageHeader title="Customers" description="Shoppers who created an account on your store, with what they have spent." />
			<Alert tone="error">{error}</Alert>
			<Input
				type="search"
				value={query}
				onChange={(e) => {
					setQuery(e.target.value);
					setPage(1);
				}}
				placeholder="Search by name or email..."
				className="max-w-md"
				aria-label="Search customers"
			/>
			{!data && !error && <LoadingBlock />}
			{data && (
				<Card className="overflow-hidden">
					{data.customers.length === 0 ? (
						<EmptyState
							icon={<Icon name="customers" />}
							title="No customer accounts yet"
							description="Shoppers can create an account from the person icon in your store header. Guest orders still appear under Orders."
						/>
					) : (
						<table className="w-full text-left text-sm">
							<thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
								<tr>
									<th className="px-5 py-3 font-medium">Customer</th>
									<th className="px-5 py-3 font-medium">Joined</th>
									<th className="px-5 py-3 font-medium">Orders</th>
									<th className="px-5 py-3 font-medium">Spent</th>
									<th className="px-5 py-3 font-medium">Last order</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-zinc-100">
								{data.customers.map((c) => (
									<tr key={c.id}>
										<td className="px-5 py-3">
											<p className="font-medium text-zinc-900">{c.name}</p>
											<p className="text-xs text-zinc-500">{c.email}</p>
										</td>
										<td className="px-5 py-3 text-zinc-500">{formatDate(c.joinedAt)}</td>
										<td className="px-5 py-3">{c.orders}</td>
										<td className="px-5 py-3 font-medium">{formatRs(c.spent)}</td>
										<td className="px-5 py-3 text-zinc-500">{c.lastOrderAt ? formatDate(c.lastOrderAt) : "—"}</td>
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
