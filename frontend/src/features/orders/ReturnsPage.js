"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Badge, Card, EmptyState, LoadingBlock, PageHeader, cx } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { Pagination } from "@/features/products/Pagination";
import { listReturns } from "./ordersApi";
import { RETURN_LABEL, RETURN_TONE, formatDate, formatRs } from "./orderStatus";

const TABS = [
	{ key: "", label: "All" },
	{ key: "requested", label: "To review" },
	{ key: "approved", label: "Approved" },
	{ key: "received", label: "To refund" },
	{ key: "refunded", label: "Refunded" },
	{ key: "rejected", label: "Rejected" },
];

export function ReturnsPage() {
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(1);
	const [data, setData] = useState(null);
	const [error, setError] = useState("");

	useEffect(() => {
		let cancelled = false;
		listReturns({ status, page })
			.then((d) => !cancelled && setData(d))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [status, page]);

	return (
		<div className="space-y-5">
			<PageHeader
				title="Returns"
				description="Customers request returns from their account after delivery. Approve, receive the items (stock goes back) and refund."
			/>
			<Alert tone="error">{error}</Alert>
			<div role="tablist" className="flex gap-1 overflow-x-auto border-b border-zinc-200">
				{TABS.map((t) => (
					<button
						key={t.key || "all"}
						type="button"
						role="tab"
						aria-selected={status === t.key}
						onClick={() => {
							setStatus(t.key);
							setPage(1);
						}}
						className={cx(
							"-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm",
							status === t.key ? "border-brand-600 font-medium text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800",
						)}
					>
						{t.label}
					</button>
				))}
			</div>
			{!data && !error && <LoadingBlock />}
			{data && (
				<Card className="overflow-hidden">
					{data.orders.length === 0 ? (
						<EmptyState icon={<Icon name="orders" />} title="No returns here" description="Return requests from customers will appear here." />
					) : (
						<ul className="divide-y divide-zinc-100">
							{data.orders.map((o) => (
								<li key={o.id}>
									<Link href={`/dashboard/orders/${o.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-zinc-50">
										<div className="min-w-0 flex-1">
											<p className="font-medium text-zinc-900">
												Order #{o.orderNumber} · {o.customer.name}
											</p>
											<p className="truncate text-sm text-zinc-500">“{o.return.reason}”</p>
										</div>
										<p className="text-sm text-zinc-500">{formatDate(o.return.requestedAt)}</p>
										<p className="font-medium">{formatRs(o.total)}</p>
										<Badge tone={RETURN_TONE[o.return.status]}>{RETURN_LABEL[o.return.status]}</Badge>
									</Link>
								</li>
							))}
						</ul>
					)}
				</Card>
			)}
			{data && <Pagination page={page} limit={20} total={data.total} onPageChange={setPage} />}
		</div>
	);
}
