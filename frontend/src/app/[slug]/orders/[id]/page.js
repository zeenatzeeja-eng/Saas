import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { formatPrice } from "@/features/storefront/format";
import { sf } from "@/features/storefront/sfClasses";
import { ClearCart } from "@/features/storefront/cart/ClearCart";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const STATUS_TEXT = {
	awaiting_payment: "Waiting for your card payment",
	pending: "Received — the store will confirm it soon",
	accepted: "Confirmed and being packed",
	shipped: "On the way",
	delivered: "Delivered",
	cancelled: "Cancelled",
};

export const metadata = { title: "Order confirmed", robots: { index: false } };

// Confirmation page. The secret token in the link proves this is the customer's order.
export default async function OrderPage({ params, searchParams }) {
	const { slug, id } = await params;
	const { token } = await searchParams;
	const [data, res] = await Promise.all([
		getPublicStore(slug),
		fetch(
			`${API_URL}/api/public/stores/${slug}/orders/${encodeURIComponent(id)}?token=${encodeURIComponent(token ?? "")}`,
			{ cache: "no-store" },
		),
	]);
	if (!data || res.status === 404) notFound();
	if (!res.ok) throw new Error("Could not load order");
	const { order } = await res.json();
	const waiting = order.status === "awaiting_payment";
	const failed = order.status === "cancelled" && order.paymentMethod === "card" && order.paymentStatus !== "paid";
	const payLabel =
		order.paymentMethod === "card"
			? order.paymentStatus === "paid"
				? "Paid by card"
				: "Card payment"
			: "Cash on Delivery";

	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-12`}>
				{order.paymentStatus === "paid" && <ClearCart />}
				<div className="mx-auto max-w-2xl">
					{waiting || failed ? (
						<div className="text-center">
							<h1 className={`${sf.heading} text-3xl font-semibold`}>
								{failed ? "Payment was not completed" : "Confirming your payment..."}
							</h1>
							<p className={`mt-2 ${sf.muted}`}>
								{failed
									? "Your order was not placed and you were not charged. You can try again from your cart."
									: "This usually takes a few seconds. Refresh this page in a moment."}
							</p>
							<Link href={failed ? `/${slug}/cart` : `/${slug}/orders/${id}?token=${token}`} className={`${sf.button} mt-8`}>
								{failed ? "Back to cart" : "Refresh"}
							</Link>
						</div>
					) : (
					<>
					<div className="text-center">
						<div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--sf-primary)] text-2xl text-[var(--sf-on-primary)]">
							✓
						</div>
						<h1 className={`${sf.heading} mt-5 text-3xl font-semibold sm:text-4xl`}>
							Thank you, {order.customer.name.split(" ")[0]}!
						</h1>
						<p className={`mt-2 ${sf.muted}`}>
							Your order <strong className="text-[var(--sf-text)]">#{order.orderNumber}</strong> has been placed.
							Keep this page to check its status.
						</p>
					</div>

					<div className={`mt-10 space-y-6 rounded-[var(--sf-radius)] border p-6 ${sf.border} ${sf.surface}`}>
						<div className="flex flex-wrap justify-between gap-2 text-sm">
							<span className={sf.muted}>Status</span>
							<span className="font-medium">{STATUS_TEXT[order.status]}</span>
						</div>
						<ul className={`space-y-3 border-t pt-5 text-sm ${sf.border}`}>
							{order.items.map((i) => (
								<li key={`${i.productId}:${i.variantId ?? ""}`} className="flex justify-between gap-3">
									<span>
										{i.name}
										{i.variantTitle ? ` (${i.variantTitle})` : ""} <span className={sf.muted}>× {i.quantity}</span>
									</span>
									<span>{formatPrice(i.lineTotal)}</span>
								</li>
							))}
						</ul>
						<dl className={`space-y-2 border-t pt-5 text-sm ${sf.border}`}>
							<div className="flex justify-between">
								<dt className={sf.muted}>Subtotal</dt>
								<dd>{formatPrice(order.subtotal)}</dd>
							</div>
							{order.discount > 0 && (
								<div className="flex justify-between">
									<dt className={sf.muted}>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
									<dd>− {formatPrice(order.discount)}</dd>
								</div>
							)}
							<div className="flex justify-between">
								<dt className={sf.muted}>Delivery</dt>
								<dd>{order.deliveryFee ? formatPrice(order.deliveryFee) : "Free"}</dd>
							</div>
							<div className="flex justify-between text-base font-semibold">
								<dt>Total ({payLabel})</dt>
								<dd>{formatPrice(order.total)}</dd>
							</div>
						</dl>
						<div className={`border-t pt-5 text-sm ${sf.border}`}>
							<p className="font-medium">Delivering to</p>
							<p className={`mt-1 ${sf.muted}`}>
								{order.customer.name} · {order.customer.phone}
								<br />
								{order.customer.address}, {order.customer.city}
							</p>
						</div>
					</div>

					<div className="mt-8 flex flex-wrap justify-center gap-3">
						<Link href={`/${slug}`} className={sf.button}>
							Continue shopping
						</Link>
						<a
							href={`/${slug}/orders/${id}/invoice?token=${token}`}
							className={`${sf.button} bg-transparent text-[var(--sf-text)] ring-1 ring-[var(--sf-border)]`}
						>
							Download invoice
						</a>
					</div>
					</>
					)}
				</div>
			</main>
		</StoreShell>
	);
}
