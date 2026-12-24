"use client";

import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, CardHeader, LoadingBlock, PageHeader, cx } from "@/components/ui";
import { useStore } from "@/features/store/useStore";
import { getOrder, updateOrderStatus, updateReturn } from "./ordersApi";
import {
	CAN_CANCEL,
	NEXT_ACTION,
	PAYMENT_LABEL,
	RETURN_ACTIONS,
	RETURN_LABEL,
	RETURN_TONE,
	STATUS_LABEL,
	STATUS_TONE,
	formatDate,
	formatRs,
	whatsappLink,
} from "./orderStatus";

const STEPS = ["pending", "accepted", "shipped", "delivered"];

// Progress line: New → Accepted → Shipped → Delivered.
function Progress({ order }) {
	if (order.status === "cancelled") {
		return <Alert tone="warning">This order was cancelled. Its items were added back to your stock.</Alert>;
	}
	const current = STEPS.indexOf(order.status);
	return (
		<ol className="grid grid-cols-4 gap-2">
			{STEPS.map((s, i) => (
				<li key={s}>
					<div className={cx("h-1.5 rounded-full", i <= current ? "bg-brand-600" : "bg-zinc-200")} />
					<p className={cx("mt-2 text-xs", i <= current ? "font-medium text-zinc-900" : "text-zinc-400")}>
						{STATUS_LABEL[s]}
					</p>
				</li>
			))}
		</ol>
	);
}

// Return requested by the customer: reason, current step and the seller's next actions.
function ReturnPanel({ order, onChange, busy }) {
	const r = order.return;
	const [refund, setRefund] = useState(String(order.total / 100));
	const actions = RETURN_ACTIONS[r.status] ?? [];
	return (
		<Card className="border-amber-200">
			<CardHeader
				title="Return"
				description={`Requested ${formatDate(r.requestedAt, true)}`}
				actions={<Badge tone={RETURN_TONE[r.status]}>{RETURN_LABEL[r.status]}</Badge>}
			/>
			<div className="space-y-4 px-5 py-4 text-sm">
				<p className="rounded-lg bg-zinc-50 px-3 py-2 text-zinc-700 ring-1 ring-zinc-200">
					<span className="font-medium">Reason:</span> {r.reason || "No reason given"}
				</p>
				{r.status === "received" && (
					<label className="flex flex-wrap items-center gap-2">
						<span className="text-zinc-600">Refund amount (Rs)</span>
						<input
							type="number"
							min={0.01}
							step="0.01"
							max={order.total / 100}
							value={refund}
							onChange={(e) => setRefund(e.target.value)}
							className="h-9 w-32 rounded-lg border border-zinc-300 px-3 text-sm"
						/>
						{order.paymentMethod === "card" && (
							<span className="text-xs text-zinc-500">Refunded to the customer&apos;s card through Stripe.</span>
						)}
					</label>
				)}
				{r.refundAmount > 0 && <p className="text-zinc-600">Refunded {formatRs(r.refundAmount)}</p>}
				{actions.length > 0 && (
					<div className="flex flex-wrap gap-2">
						{actions.map((a) => (
							<Button
								key={a.status}
								size="sm"
								variant={a.variant}
								loading={busy === `return-${a.status}`}
								disabled={Boolean(busy)}
								onClick={() =>
									onChange(a.status, a.status === "refunded" ? Math.round(Number(refund) * 100) : undefined)
								}
							>
								{a.label}
							</Button>
						))}
					</div>
				)}
			</div>
		</Card>
	);
}

export function OrderDetail({ orderId }) {
	const { store } = useStore();
	const [order, setOrder] = useState(null);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [busy, setBusy] = useState("");

	useEffect(() => {
		let cancelled = false;
		getOrder(orderId)
			.then((d) => {
				if (!cancelled) setOrder(d.order);
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, [orderId]);

	async function changeStatus(status) {
		if (status === "cancelled" && !window.confirm("Cancel this order? Its items go back into stock.")) return;
		setBusy(status);
		setError("");
		setNotice("");
		try {
			const d = await updateOrderStatus(orderId, status);
			setOrder(d.order);
			setNotice(`Order marked ${STATUS_LABEL[status].toLowerCase()}`);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy("");
		}
	}

	async function changeReturn(status, refundAmount) {
		if (status === "refunded" && !window.confirm(`Refund ${formatRs(refundAmount)} to the customer?`)) return;
		setBusy(`return-${status}`);
		setError("");
		setNotice("");
		try {
			const d = await updateReturn(orderId, { status, ...(refundAmount ? { refundAmount } : {}) });
			setOrder(d.order);
			setNotice(RETURN_LABEL[status]);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy("");
		}
	}

	if (!order) {
		return (
			<div>
				<PageHeader title="Order" back={{ href: "/dashboard/orders", label: "Orders" }} />
				<Alert tone="error">{error}</Alert>
				{!error && <LoadingBlock />}
			</div>
		);
	}

	const next = NEXT_ACTION[order.status];
	const c = order.customer;
	const waText = `Assalam o Alaikum ${c.name}, this is ${store?.name ?? "the store"} about your order #${order.orderNumber} (${formatRs(order.total)}).`;

	return (
		<div>
			<PageHeader
				back={{ href: "/dashboard/orders", label: "Orders" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						Order #{order.orderNumber}
						<Badge tone={STATUS_TONE[order.status]}>{STATUS_LABEL[order.status]}</Badge>
					</span>
				}
				description={`Placed ${formatDate(order.createdAt, true)}${order.source === "manual" ? " · created by you" : ""}`}
				actions={
					<>
						<Button variant="secondary" href={`/dashboard/orders/${order.id}/invoice`}>
							Invoice
						</Button>
						{CAN_CANCEL.includes(order.status) && (
							<Button variant="danger-outline" onClick={() => changeStatus("cancelled")} loading={busy === "cancelled"} disabled={Boolean(busy)}>
								Cancel order
							</Button>
						)}
						{next && (
							<Button onClick={() => changeStatus(next.status)} loading={busy === next.status} disabled={Boolean(busy)}>
								{next.label}
							</Button>
						)}
					</>
				}
			/>

			<div className="space-y-4">
				<Alert tone="success" onDismiss={() => setNotice("")}>
					{notice}
				</Alert>
				<Alert tone="error">{error}</Alert>

				<Card className="p-5">
					<Progress order={order} />
				</Card>

				{order.return && <ReturnPanel order={order} onChange={changeReturn} busy={busy} />}

				<div className="grid gap-4 lg:grid-cols-3">
					<Card className="lg:col-span-2">
						<CardHeader title={`Items (${order.itemsCount})`} />
						<ul className="divide-y divide-zinc-100">
							{order.items.map((i) => (
								<li key={`${i.productId}:${i.variantId ?? ""}`} className="flex items-center gap-4 px-5 py-3">
									<div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-200">
										{i.image && (
											// eslint-disable-next-line @next/next/no-img-element
											<img src={i.image} alt="" className="h-full w-full object-cover" />
										)}
									</div>
									<div className="min-w-0 flex-1">
										<p className="truncate text-sm font-medium text-zinc-900">{i.name}</p>
										{i.variantTitle && <p className="text-xs font-medium text-brand-700">{i.variantTitle}</p>}
										<p className="text-xs text-zinc-500">
											{formatRs(i.price)} × {i.quantity}
											{i.sku ? ` · SKU ${i.sku}` : ""}
										</p>
									</div>
									<p className="text-sm font-medium">{formatRs(i.lineTotal)}</p>
								</li>
							))}
						</ul>
						<dl className="space-y-2 border-t border-zinc-100 px-5 py-4 text-sm">
							<div className="flex justify-between">
								<dt className="text-zinc-500">Subtotal</dt>
								<dd>{formatRs(order.subtotal)}</dd>
							</div>
							{order.discount > 0 && (
								<div className="flex justify-between text-emerald-700">
									<dt>Discount ({order.couponCode})</dt>
									<dd>− {formatRs(order.discount)}</dd>
								</div>
							)}
							<div className="flex justify-between">
								<dt className="text-zinc-500">Delivery</dt>
								<dd>{order.deliveryFee ? formatRs(order.deliveryFee) : "Free"}</dd>
							</div>
							<div className="flex justify-between text-base font-semibold">
								<dt>Total</dt>
								<dd>{formatRs(order.total)}</dd>
							</div>
							<div className="flex justify-between pt-1">
								<dt className="text-zinc-500">Payment</dt>
								<dd>
									<Badge tone={order.paymentStatus === "paid" ? "success" : order.paymentStatus === "refunded" ? "neutral" : "warning"}>
										{PAYMENT_LABEL[order.paymentMethod]} ·{" "}
										{order.paymentStatus === "paid" ? "Paid" : order.paymentStatus === "refunded" ? "Refunded" : "To collect"}
									</Badge>
								</dd>
							</div>
						</dl>
					</Card>

					<div className="space-y-4">
						<Card>
							<CardHeader title="Customer" />
							<div className="space-y-3 px-5 py-4 text-sm">
								<p className="font-medium text-zinc-900">{c.name}</p>
								<p>
									<a href={`tel:${c.phone}`} className="text-brand-700 hover:underline">
										{c.phone}
									</a>
								</p>
								{c.email && <p className="text-zinc-600">{c.email}</p>}
								<Button
									size="sm"
									variant="secondary"
									href={whatsappLink(c.phone, waText)}
									target="_blank"
									rel="noreferrer"
									className="w-full"
								>
									Message on WhatsApp
								</Button>
							</div>
						</Card>
						<Card>
							<CardHeader title="Delivery address" />
							<div className="space-y-2 px-5 py-4 text-sm text-zinc-700">
								<p>
									{c.address}
									<br />
									{c.city}
								</p>
								{c.notes && (
									<p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Note: {c.notes}</p>
								)}
							</div>
						</Card>
						<Card>
							<CardHeader title="History" />
							<ol className="space-y-3 px-5 py-4">
								{[...order.statusHistory].reverse().map((h, idx) => (
									<li key={`${h.status}-${idx}`} className="flex gap-3 text-sm">
										<span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
										<div>
											<p className="font-medium text-zinc-900">{STATUS_LABEL[h.status]}</p>
											<p className="text-xs text-zinc-500">{formatDate(h.at, true)}</p>
											{h.note && <p className="text-xs text-zinc-600">{h.note}</p>}
										</div>
									</li>
								))}
							</ol>
						</Card>
					</div>
				</div>
			</div>
		</div>
	);
}
