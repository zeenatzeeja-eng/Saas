"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Badge, Button, Card, EmptyState, Input, LoadingBlock, PageHeader, cx } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { useStore } from "@/features/store/useStore";
import { Pagination } from "@/features/products/Pagination";
import { useDebouncedValue } from "@/features/products/useDebouncedValue";
import { listOrders } from "./ordersApi";
import { STATUS_LABEL, STATUS_TABS, STATUS_TONE, formatDate, formatRs } from "./orderStatus";

const PAGE_SIZE = 20;

export function OrdersPage() {
	const router = useRouter();
	const { store } = useStore();
	const [status, setStatus] = useState("");
	const [query, setQuery] = useState("");
	const [page, setPage] = useState(1);
	const [data, setData] = useState(null);
	const [error, setError] = useState("");
	const search = useDebouncedValue(query.trim());

	useEffect(() => {
		let cancelled = false;
		listOrders({ status, q: search, page, limit: PAGE_SIZE })
			.then((d) => {
				if (cancelled) return;
				setData(d);
				setError("");
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, [status, search, page]);

	const counts = data?.counts;
	const noOrdersAtAll = counts && counts.all === 0;

	return (
		<div className="space-y-5">
			<PageHeader
				title="Orders"
				description="Accept new orders, ship them and mark them delivered."
				actions={
					<Button href="/dashboard/orders/new">
						<Icon name="plus" className="h-4 w-4" />
						Create order
					</Button>
				}
			/>
			<Alert tone="error">{error}</Alert>

			{!data && !error && <LoadingBlock />}

			{noOrdersAtAll && (
				<Card>
					<EmptyState
						icon={<Icon name="orders" />}
						title="Your first order is on the way"
						description="Orders appear here as soon as a customer checks out. Share your store link to get your first sale."
						action={
							store && (
								<a
									href={`/${store.slug}`}
									target="_blank"
									rel="noreferrer"
									className="text-sm font-medium text-brand-700 hover:underline"
								>
									Open your store →
								</a>
							)
						}
					/>
				</Card>
			)}

			{data && !noOrdersAtAll && (
				<>
					<div role="tablist" aria-label="Order status" className="flex gap-1 overflow-x-auto border-b border-zinc-200">
						{STATUS_TABS.map((t) => {
							const active = status === t.key;
							return (
								<button
									key={t.key || "all"}
									type="button"
									role="tab"
									aria-selected={active}
									onClick={() => {
										setStatus(t.key);
										setPage(1);
									}}
									className={cx(
										"-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors",
										active
											? "border-brand-600 font-medium text-zinc-900"
											: "border-transparent text-zinc-500 hover:text-zinc-800",
									)}
								>
									{t.label}
									<span
										className={cx(
											"rounded-full px-1.5 text-xs",
											t.key === "pending" && counts[t.countKey] > 0
												? "bg-amber-100 text-amber-800"
												: "bg-zinc-100 text-zinc-600",
										)}
									>
										{counts[t.countKey]}
									</span>
								</button>
							);
						})}
					</div>

					<Input
						type="search"
						value={query}
						onChange={(e) => {
							setQuery(e.target.value);
							setPage(1);
						}}
						placeholder="Search by order number, customer name or phone..."
						aria-label="Search orders"
						className="max-w-md"
					/>

					<Card className="overflow-hidden">
						{data.orders.length === 0 ? (
							<EmptyState title="No orders here" description="Try another tab or clear the search." />
						) : (
							<div className="overflow-x-auto">
								<table className="w-full text-left text-sm">
									<thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium uppercase tracking-wide text-zinc-500">
										<tr>
											<th className="px-5 py-3">Order</th>
											<th className="px-5 py-3">Date</th>
											<th className="px-5 py-3">Customer</th>
											<th className="px-5 py-3">Items</th>
											<th className="px-5 py-3">Total</th>
											<th className="px-5 py-3">Payment</th>
											<th className="px-5 py-3">Status</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-zinc-100">
										{data.orders.map((o) => (
											<tr
												key={o.id}
												onClick={() => router.push(`/dashboard/orders/${o.id}`)}
												className="cursor-pointer hover:bg-zinc-50"
											>
												<td className="px-5 py-3.5 font-medium">
													<Link href={`/dashboard/orders/${o.id}`} className="text-brand-700 hover:underline" onClick={(e) => e.stopPropagation()}>
														#{o.orderNumber}
													</Link>
												</td>
												<td className="whitespace-nowrap px-5 py-3.5 text-zinc-500">{formatDate(o.createdAt, true)}</td>
												<td className="px-5 py-3.5">
													<p className="font-medium text-zinc-900">{o.customer.name}</p>
													<p className="text-xs text-zinc-500">
														{o.customer.phone} · {o.customer.city}
													</p>
												</td>
												<td className="px-5 py-3.5 text-zinc-600">{o.itemsCount}</td>
												<td className="whitespace-nowrap px-5 py-3.5 font-medium">{formatRs(o.total)}</td>
												<td className="px-5 py-3.5">
													<Badge tone={o.paymentStatus === "paid" ? "success" : "neutral"}>
														{o.paymentMethod === "card" ? "Card" : o.paymentMethod === "manual" ? "Paid to store" : "COD"} ·{" "}
														{o.paymentStatus === "paid" ? "Paid" : o.paymentStatus === "refunded" ? "Refunded" : "Unpaid"}
													</Badge>
												</td>
												<td className="px-5 py-3.5">
													<Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge>
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						)}
					</Card>

					<Pagination page={page} limit={PAGE_SIZE} total={data.total} onPageChange={setPage} />
				</>
			)}
		</div>
	);
}
