"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCustomer } from "./CustomerProvider";
import { myOrder, requestReturn } from "./accountApi";
import { formatPrice } from "../format";
import { RETURN_TEXT, SHOPPER_STATUS, shortDate } from "../orderLabels";
import { sf } from "../sfClasses";
import { inputClass } from "./AuthForm";

export function AccountOrder({ slug, orderId, returnDays }) {
	const router = useRouter();
	const { customer, loading } = useCustomer();
	const [order, setOrder] = useState(null);
	const [error, setError] = useState("");
	const [showReturn, setShowReturn] = useState(false);
	const [reason, setReason] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		if (loading) return;
		if (!customer) {
			router.replace(`/${slug}/account/login?next=/${slug}/account/orders/${orderId}`);
			return;
		}
		let cancelled = false;
		myOrder(slug, orderId)
			.then((d) => !cancelled && setOrder(d.order))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [customer, loading, slug, orderId, router]);

	async function submitReturn(e) {
		e.preventDefault();
		setBusy(true);
		setError("");
		try {
			const d = await requestReturn(slug, orderId, reason);
			setOrder(d.order);
			setShowReturn(false);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}

	if (error && !order) return <p role="alert" className="py-20 text-center text-red-600">{error}</p>;
	if (!order) return <div className={`h-64 animate-pulse rounded-[var(--sf-radius)] ${sf.surface}`} />;

	return (
		<div className="mx-auto max-w-3xl space-y-6">
			<Link href={`/${slug}/account`} className={`text-sm ${sf.muted} ${sf.link}`}>
				← My account
			</Link>
			<div className="flex flex-wrap items-end justify-between gap-3">
				<div>
					<h1 className={`${sf.heading} text-3xl font-semibold`}>Order #{order.orderNumber}</h1>
					<p className={sf.muted}>Placed {shortDate(order.createdAt)}</p>
				</div>
				<span className="rounded-full bg-[var(--sf-surface)] px-3 py-1 text-sm font-medium">{SHOPPER_STATUS[order.status]}</span>
			</div>

			{order.return && (
				<p className="rounded-[var(--sf-radius)] bg-[var(--sf-surface)] px-4 py-3 text-sm">
					<strong>Return:</strong> {RETURN_TEXT[order.return.status]}
				</p>
			)}

			<div className={`divide-y rounded-[var(--sf-radius)] border ${sf.border} [&>*]:border-[var(--sf-border)]`}>
				{order.items.map((i) => (
					<div key={`${i.productId}:${i.variantId ?? ""}`} className="flex items-center gap-4 p-4">
						<div className={`h-16 w-14 shrink-0 ${sf.frame}`}>
							{i.image && (
								// eslint-disable-next-line @next/next/no-img-element
								<img src={i.image} alt="" className="h-full w-full object-cover" />
							)}
						</div>
						<div className="min-w-0 flex-1">
							<p className="font-medium">{i.name}</p>
							{i.variantTitle && <p className="text-sm">{i.variantTitle}</p>}
							<p className={`text-sm ${sf.muted}`}>{formatPrice(i.price)} × {i.quantity}</p>
						</div>
						<p className="font-medium">{formatPrice(i.lineTotal)}</p>
					</div>
				))}
				<dl className="space-y-1 p-4 text-sm">
					<div className="flex justify-between"><dt className={sf.muted}>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
					{order.discount > 0 && <div className="flex justify-between"><dt className={sf.muted}>Discount</dt><dd>− {formatPrice(order.discount)}</dd></div>}
					<div className="flex justify-between"><dt className={sf.muted}>Delivery</dt><dd>{order.deliveryFee ? formatPrice(order.deliveryFee) : "Free"}</dd></div>
					<div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
					<div className="flex justify-between"><dt className={sf.muted}>Payment</dt><dd>{order.paymentMethod === "card" ? "Card" : "Cash on delivery"} · {order.paymentStatus}</dd></div>
				</dl>
			</div>

			<div className="flex flex-wrap gap-3">
				<a href={`/${slug}/account/orders/${order.id}/invoice`} className={`${sf.button} bg-transparent text-[var(--sf-text)] ring-1 ring-[var(--sf-border)]`}>
					Download invoice
				</a>
				{order.canReturn && !showReturn && (
					<button type="button" onClick={() => setShowReturn(true)} className={sf.button}>
						Request a return
					</button>
				)}
			</div>

			{showReturn && (
				<form onSubmit={submitReturn} className={`space-y-3 rounded-[var(--sf-radius)] border p-5 ${sf.border}`}>
					<p className="font-medium">Request a return</p>
					<p className={`text-sm ${sf.muted}`}>Returns are accepted within {returnDays} days of delivery. Tell the store what went wrong.</p>
					<textarea required minLength={5} maxLength={500} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} placeholder="e.g. Wrong shade delivered" />
					{error && <p role="alert" className="text-sm text-red-600">{error}</p>}
					<div className="flex gap-3">
						<button type="submit" disabled={busy} className={sf.button}>{busy ? "Sending..." : "Send request"}</button>
						<button type="button" onClick={() => setShowReturn(false)} className={`text-sm ${sf.link}`}>Cancel</button>
					</div>
				</form>
			)}
		</div>
	);
}
