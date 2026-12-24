// Printable invoice (A4). Plain black-on-white so it prints and saves to PDF cleanly.
// store: { name, logo, contact }, order: the API order shape.

function rs(paisa) {
	return `Rs ${(paisa / 100).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function date(iso) {
	return new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });
}

const PAYMENT = { cod: "Cash on delivery", card: "Card (Stripe)", manual: "Paid to store" };

export function Invoice({ store, order }) {
	const c = order.customer;
	const contact = store.contact ?? {};
	const paid = order.paymentStatus === "paid";
	return (
		<article className="mx-auto w-full max-w-3xl bg-white p-10 text-[13px] leading-6 text-zinc-900 shadow-sm ring-1 ring-zinc-200 print:max-w-none print:p-0 print:shadow-none print:ring-0">
			<header className="flex flex-wrap items-start justify-between gap-6 border-b border-zinc-200 pb-6">
				<div className="flex items-center gap-3">
					{store.logo && (
						// eslint-disable-next-line @next/next/no-img-element
						<img src={store.logo} alt="" className="h-12 w-auto max-w-[140px] object-contain" />
					)}
					<div>
						<p className="text-lg font-semibold">{store.name}</p>
						<p className="text-zinc-500">
							{[contact.address, contact.city].filter(Boolean).join(", ")}
							{contact.phone && <><br />{contact.phone}</>}
							{contact.email && <><br />{contact.email}</>}
						</p>
					</div>
				</div>
				<div className="text-right">
					<p className="text-2xl font-semibold tracking-tight">INVOICE</p>
					<p className="text-zinc-500">No. INV-{order.orderNumber}</p>
					<p className="text-zinc-500">Date: {date(order.createdAt)}</p>
					<p className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-semibold ${paid ? "bg-emerald-50 text-emerald-700" : order.paymentStatus === "refunded" ? "bg-zinc-100 text-zinc-600" : "bg-amber-50 text-amber-700"}`}>
						{paid ? "PAID" : order.paymentStatus === "refunded" ? "REFUNDED" : "PAYMENT DUE"}
					</p>
				</div>
			</header>

			<section className="grid gap-6 py-6 sm:grid-cols-2">
				<div>
					<p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Bill to</p>
					<p className="mt-1 font-medium">{c.name}</p>
					<p className="text-zinc-600">
						{c.address}, {c.city}
						<br />
						{c.phone}
						{c.email && <><br />{c.email}</>}
					</p>
				</div>
				<div className="sm:text-right">
					<p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Order</p>
					<p className="mt-1">#{order.orderNumber}</p>
					<p className="text-zinc-600">Payment: {PAYMENT[order.paymentMethod] ?? order.paymentMethod}</p>
				</div>
			</section>

			<table className="w-full border-collapse">
				<thead>
					<tr className="border-y border-zinc-200 text-left text-xs uppercase tracking-wider text-zinc-500">
						<th className="py-2 pr-2 font-semibold">Item</th>
						<th className="py-2 pr-2 text-right font-semibold">Price</th>
						<th className="py-2 pr-2 text-right font-semibold">Qty</th>
						<th className="py-2 text-right font-semibold">Amount</th>
					</tr>
				</thead>
				<tbody>
					{order.items.map((i) => (
						<tr key={`${i.productId}:${i.variantId ?? ""}`} className="border-b border-zinc-100">
							<td className="py-2.5 pr-2">
								{i.name}
								{i.variantTitle && <span className="block text-xs text-zinc-600">{i.variantTitle}</span>}
								{i.sku && <span className="block text-xs text-zinc-500">SKU {i.sku}</span>}
							</td>
							<td className="py-2.5 pr-2 text-right">{rs(i.price)}</td>
							<td className="py-2.5 pr-2 text-right">{i.quantity}</td>
							<td className="py-2.5 text-right">{rs(i.lineTotal)}</td>
						</tr>
					))}
				</tbody>
			</table>

			<dl className="ml-auto mt-4 w-full max-w-xs space-y-1">
				<div className="flex justify-between">
					<dt className="text-zinc-500">Subtotal</dt>
					<dd>{rs(order.subtotal)}</dd>
				</div>
				{order.discount > 0 && (
					<div className="flex justify-between">
						<dt className="text-zinc-500">Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
						<dd>− {rs(order.discount)}</dd>
					</div>
				)}
				<div className="flex justify-between">
					<dt className="text-zinc-500">Delivery</dt>
					<dd>{order.deliveryFee ? rs(order.deliveryFee) : "Free"}</dd>
				</div>
				<div className="flex justify-between border-t border-zinc-300 pt-2 text-base font-semibold">
					<dt>Total</dt>
					<dd>{rs(order.total)}</dd>
				</div>
				{order.return?.refundAmount > 0 && (
					<div className="flex justify-between text-zinc-600">
						<dt>Refunded</dt>
						<dd>− {rs(order.return.refundAmount)}</dd>
					</div>
				)}
			</dl>

			<footer className="mt-10 border-t border-zinc-200 pt-4 text-center text-xs text-zinc-500">
				Thank you for shopping with {store.name}.
			</footer>
		</article>
	);
}
