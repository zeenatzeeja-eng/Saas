"use client";

import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, EmptyState, LoadingBlock, PageHeader } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { useStore } from "@/features/store/useStore";
import { Pagination } from "@/features/products/Pagination";
import { dismissAbandoned, listAbandoned, markReminded } from "./ordersApi";
import { formatDate, formatRs, whatsappLink } from "./orderStatus";

export function AbandonedPage() {
	const { store } = useStore();
	const [page, setPage] = useState(1);
	const [data, setData] = useState(null);
	const [error, setError] = useState("");
	const [reload, setReload] = useState(0);

	useEffect(() => {
		let cancelled = false;
		listAbandoned(page)
			.then((d) => !cancelled && setData(d))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [page, reload]);

	function reminder(cart) {
		const first = cart.customer.name?.split(" ")[0] || "there";
		const link = store ? `${window.location.origin}/${store.slug}/cart` : "";
		const items = cart.items.map((i) => `${i.name} × ${i.quantity}`).join(", ");
		return `Hi ${first}! You left ${items} in your cart at ${store?.name}. Complete your order here: ${link}`;
	}

	async function onRemind(cart) {
		await markReminded(cart.id).catch(() => {});
		setReload((n) => n + 1);
	}

	async function onDismiss(cart) {
		await dismissAbandoned(cart.id).catch((err) => setError(err.message));
		setReload((n) => n + 1);
	}

	return (
		<div className="space-y-5">
			<PageHeader
				title="Abandoned carts"
				description="Shoppers who entered their phone or email at checkout but did not order (after 30 minutes). A friendly WhatsApp reminder brings many of them back."
			/>
			<Alert tone="error">{error}</Alert>
			{!data && !error && <LoadingBlock />}
			{data && (
				<>
					{data.total > 0 && (
						<div className="grid gap-4 sm:grid-cols-2">
							<Card className="p-5">
								<p className="text-sm text-zinc-500">Abandoned carts</p>
								<p className="mt-2 text-2xl font-semibold">{data.total}</p>
							</Card>
							<Card className="p-5">
								<p className="text-sm text-zinc-500">Value you could recover</p>
								<p className="mt-2 text-2xl font-semibold">{formatRs(data.value)}</p>
							</Card>
						</div>
					)}
					<Card className="overflow-hidden">
						{data.carts.length === 0 ? (
							<EmptyState
								icon={<Icon name="orders" />}
								title="No abandoned carts"
								description="When a shopper leaves checkout without ordering, they show up here so you can follow up."
							/>
						) : (
							<ul className="divide-y divide-zinc-100">
								{data.carts.map((c) => (
									<li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
										<div className="min-w-0 flex-1">
											<p className="font-medium text-zinc-900">{c.customer.name || "Unnamed shopper"}</p>
											<p className="text-xs text-zinc-500">
												{[c.customer.phone, c.customer.email].filter(Boolean).join(" · ")} · {formatDate(c.updatedAt, true)}
											</p>
											<p className="mt-1 truncate text-sm text-zinc-600">
												{c.items.map((i) => `${i.name}${i.variantTitle ? ` (${i.variantTitle})` : ""} × ${i.quantity}`).join(", ")}
											</p>
										</div>
										<p className="font-semibold">{formatRs(c.subtotal)}</p>
										{c.remindedAt && <Badge tone="success">Reminded {formatDate(c.remindedAt)}</Badge>}
										<div className="flex gap-2">
											{c.customer.phone && (
												<Button
													size="sm"
													href={whatsappLink(c.customer.phone, reminder(c))}
													target="_blank"
													rel="noreferrer"
													onClick={() => onRemind(c)}
												>
													Send WhatsApp reminder
												</Button>
											)}
											{!c.customer.phone && c.customer.email && (
												<Button
													size="sm"
													href={`mailto:${c.customer.email}?subject=${encodeURIComponent(`Your cart at ${store?.name}`)}&body=${encodeURIComponent(reminder(c))}`}
													onClick={() => onRemind(c)}
												>
													Email reminder
												</Button>
											)}
											<Button size="sm" variant="ghost" onClick={() => onDismiss(c)} aria-label="Dismiss">
												Dismiss
											</Button>
										</div>
									</li>
								))}
							</ul>
						)}
					</Card>
					<Pagination page={page} limit={20} total={data.total} onPageChange={setPage} />
				</>
			)}
		</div>
	);
}
