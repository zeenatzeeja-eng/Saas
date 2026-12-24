"use client";

import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, EmptyState, Input, LoadingBlock, PageHeader } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { Pagination } from "@/features/products/Pagination";
import { useDebouncedValue } from "@/features/products/useDebouncedValue";
import { listOrders } from "./ordersApi";
import { formatDate, formatRs } from "./orderStatus";

// Every order has an invoice (INV-<order number>). Cancelled orders are left out.
export function InvoicesPage() {
	const [page, setPage] = useState(1);
	const [query, setQuery] = useState("");
	const search = useDebouncedValue(query.trim());
	const [data, setData] = useState(null);
	const [error, setError] = useState("");

	useEffect(() => {
		let cancelled = false;
		listOrders({ q: search, page })
			.then((d) => !cancelled && setData(d))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [search, page]);

	const rows = data?.orders.filter((o) => o.status !== "cancelled") ?? [];

	return (
		<div className="space-y-5">
			<PageHeader title="Invoices" description="Print or save any invoice as PDF. Customers can download theirs from their account." />
			<Alert tone="error">{error}</Alert>
			<Input
				type="search"
				value={query}
				onChange={(e) => {
					setQuery(e.target.value);
					setPage(1);
				}}
				placeholder="Search by order number, name or phone..."
				className="max-w-md"
				aria-label="Search invoices"
			/>
			{!data && !error && <LoadingBlock />}
			{data && (
				<Card className="overflow-hidden">
					{rows.length === 0 ? (
						<EmptyState icon={<Icon name="page" />} title="No invoices yet" description="An invoice is created with every order." />
					) : (
						<table className="w-full text-left text-sm">
							<thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
								<tr>
									<th className="px-5 py-3 font-medium">Invoice</th>
									<th className="px-5 py-3 font-medium">Date</th>
									<th className="px-5 py-3 font-medium">Customer</th>
									<th className="px-5 py-3 font-medium">Amount</th>
									<th className="px-5 py-3 font-medium">Status</th>
									<th className="px-5 py-3" />
								</tr>
							</thead>
							<tbody className="divide-y divide-zinc-100">
								{rows.map((o) => (
									<tr key={o.id}>
										<td className="px-5 py-3 font-medium">INV-{o.orderNumber}</td>
										<td className="px-5 py-3 text-zinc-500">{formatDate(o.createdAt)}</td>
										<td className="px-5 py-3">{o.customer.name}</td>
										<td className="px-5 py-3 font-medium">{formatRs(o.total)}</td>
										<td className="px-5 py-3">
											<Badge tone={o.paymentStatus === "paid" ? "success" : o.paymentStatus === "refunded" ? "neutral" : "warning"}>
												{o.paymentStatus === "paid" ? "Paid" : o.paymentStatus === "refunded" ? "Refunded" : "Due"}
											</Badge>
										</td>
										<td className="px-5 py-3 text-right">
											<Button size="sm" variant="secondary" href={`/dashboard/orders/${o.id}/invoice`}>
												View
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
