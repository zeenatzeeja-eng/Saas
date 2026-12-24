"use client";

import Link from "next/link";
import { useEffect } from "react";
import { lineKey, useCart } from "./CartProvider";
import { useCartQuote } from "./useCartQuote";
import { QuantityStepper } from "./AddToCart";
import { formatPrice } from "../format";
import { sf } from "../sfClasses";

export function OrderSummary({ quote, children, paymentLabel = "Cash on Delivery" }) {
	const toFree =
		quote.freeDeliveryOver !== null && quote.deliveryFee > 0
			? quote.freeDeliveryOver - (quote.subtotal - (quote.discount ?? 0))
			: 0;
	return (
		<div className={`space-y-4 rounded-[var(--sf-radius)] border p-6 ${sf.border} ${sf.surface}`}>
			<h2 className={`${sf.heading} text-lg font-semibold`}>Order summary</h2>
			<dl className="space-y-2 text-sm">
				<div className="flex justify-between">
					<dt className={sf.muted}>Subtotal</dt>
					<dd>{formatPrice(quote.subtotal)}</dd>
				</div>
				{quote.discount > 0 && (
					<div className="flex justify-between text-emerald-700">
						<dt>Discount{quote.coupon?.code ? ` (${quote.coupon.code})` : ""}</dt>
						<dd>− {formatPrice(quote.discount)}</dd>
					</div>
				)}
				<div className="flex justify-between">
					<dt className={sf.muted}>Delivery</dt>
					<dd>{quote.deliveryFee === 0 ? "Free" : formatPrice(quote.deliveryFee)}</dd>
				</div>
				<div className={`flex justify-between border-t pt-3 text-base font-semibold ${sf.border}`}>
					<dt>Total</dt>
					<dd>{formatPrice(quote.total)}</dd>
				</div>
			</dl>
			{toFree > 0 && (
				<div className="space-y-2">
					<p className="text-xs">
						Add <strong>{formatPrice(toFree)}</strong> more for free delivery
					</p>
					<div className="h-1.5 overflow-hidden rounded-full bg-[var(--sf-border)]">
						<div
							className="h-full rounded-full bg-[var(--sf-primary)]"
							style={{ width: `${Math.min(100, ((quote.subtotal - (quote.discount ?? 0)) / quote.freeDeliveryOver) * 100)}%` }}
						/>
					</div>
				</div>
			)}
			<p className={`text-xs ${sf.muted}`}>Payment: {paymentLabel}</p>
			{children}
		</div>
	);
}

export function CartView({ slug }) {
	const { items, setQuantity, remove, ready } = useCart();
	const { quote, error, loading } = useCartQuote(slug);

	// Drop products the store no longer sells, so the cart can still check out.
	useEffect(() => {
		if (!quote) return;
		const gone = quote.problems.filter((p) => p.available === undefined && !/Choose an option/.test(p.message));
		gone.forEach((p) => remove(lineKey(p.productId, p.variantId)));
	}, [quote, remove]);

	if (ready && items.length === 0) {
		return (
			<div className="py-24 text-center">
				<h1 className={`${sf.heading} text-3xl font-semibold`}>Your cart is empty</h1>
				<p className={`mt-2 ${sf.muted}`}>Find something you love and add it here.</p>
				<Link href={`/${slug}`} className={`${sf.button} mt-8`}>
					Continue shopping
				</Link>
			</div>
		);
	}

	const problemFor = (item) => quote?.problems.find((p) => lineKey(p.productId, p.variantId) === item.key);
	const lineFor = (item) => quote?.items.find((l) => lineKey(l.productId, l.variantId) === item.key);

	return (
		<div>
			<h1 className={`${sf.heading} text-3xl font-semibold sm:text-4xl`}>Your cart</h1>
			{error && <p role="alert" className="mt-4 rounded-[var(--sf-radius)] bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

			<div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
				<ul className={`divide-y border-y ${sf.border} [&>li]:border-[var(--sf-border)]`}>
					{items.map((item) => {
						const line = lineFor(item);
						const problem = problemFor(item);
						const price = line?.price ?? item.price;
						return (
							<li key={item.key} className="flex gap-4 py-5">
								<div className={`h-24 w-20 shrink-0 ${sf.frame}`}>
									{item.image && (
										// eslint-disable-next-line @next/next/no-img-element
										<img src={item.image} alt="" className="h-full w-full object-cover" />
									)}
								</div>
								<div className="flex min-w-0 flex-1 flex-col gap-2">
									<div className="flex justify-between gap-4">
										<Link href={`/${slug}/products/${item.productId}`} className={`font-medium ${sf.link}`}>
											{line?.name ?? item.name}
										</Link>
										<p className="shrink-0 font-semibold">{formatPrice(price * item.quantity)}</p>
									</div>
									{item.variantTitle && <p className="text-sm">{item.variantTitle}</p>}
									<p className={`text-sm ${sf.muted}`}>{formatPrice(price)} each</p>
									{problem && <p className="text-sm text-red-600">{problem.message}</p>}
									<div className="mt-auto flex items-center gap-4">
										<QuantityStepper
											value={item.quantity}
											max={Math.max(1, Math.min(line?.available ?? 20, 20))}
											onChange={(q) => setQuantity(item.key, q)}
											label={item.name}
										/>
										<button type="button" onClick={() => remove(item.key)} className={`text-sm ${sf.muted} ${sf.link}`}>
											Remove
										</button>
									</div>
								</div>
							</li>
						);
					})}
				</ul>

				<div>
					{loading || !quote ? (
						<div className={`h-56 animate-pulse rounded-[var(--sf-radius)] ${sf.surface}`} />
					) : (
						<OrderSummary
							quote={quote}
							paymentLabel={[quote.payments?.cod && "Cash on Delivery", quote.payments?.card && "Card"].filter(Boolean).join(" or ")}
						>
							{quote.problems.length > 0 ? (
								<p className="text-sm text-red-600">Fix the items marked above to continue.</p>
							) : (
								<Link href={`/${slug}/checkout`} className={`${sf.button} w-full py-4`}>
									Checkout
								</Link>
							)}
							<Link href={`/${slug}`} className={`block text-center text-sm ${sf.link}`}>
								Continue shopping
							</Link>
						</OrderSummary>
					)}
				</div>
			</div>
		</div>
	);
}
