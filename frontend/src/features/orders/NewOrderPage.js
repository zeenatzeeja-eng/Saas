"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, CardHeader, Checkbox, Field, Input, PageHeader, Textarea } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { listProducts } from "@/features/products/productsApi";
import { useDebouncedValue } from "@/features/products/useDebouncedValue";
import { createManualOrder, getDelivery } from "./ordersApi";
import { formatRs } from "./orderStatus";

const EMPTY_CUSTOMER = { name: "", phone: "", email: "", address: "", city: "", notes: "" };

// Search results as sellable choices: a plain product, or one entry per active variant.
function toChoices(products) {
	return products.flatMap((p) =>
		p.variants?.length
			? p.variants
					.filter((v) => v.isActive)
					.map((v) => ({
						key: `${p.id}:${v.id}`,
						productId: p.id,
						variantId: v.id,
						name: `${p.name} (${v.title})`,
						price: v.price,
						stock: v.stock,
						image: p.images[0]?.url,
						isActive: p.isActive,
					}))
			: [{ key: p.id, productId: p.id, variantId: null, name: p.name, price: p.price, stock: p.stock, image: p.images[0]?.url, isActive: p.isActive }],
	);
}

// Seller creates an order for a phone, WhatsApp or walk-in sale. Stock is reserved like any order.
export function NewOrderPage() {
	const router = useRouter();
	const [query, setQuery] = useState("");
	const search = useDebouncedValue(query.trim());
	const [results, setResults] = useState([]);
	const [lines, setLines] = useState([]); // { product, quantity }
	const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
	const [deliveryRs, setDeliveryRs] = useState("");
	const [paid, setPaid] = useState(false);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let cancelled = false;
		listProducts({ q: search, limit: 6 })
			.then((d) => !cancelled && setResults(toChoices(d.products)))
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [search]);

	// Start from the store's usual delivery charge.
	useEffect(() => {
		getDelivery()
			.then(({ delivery }) => setDeliveryRs(String(delivery.fee / 100)))
			.catch(() => {});
	}, []);

	function add(choice) {
		setLines((prev) => {
			const found = prev.find((l) => l.product.key === choice.key);
			if (found) {
				return prev.map((l) =>
					l.product.key === choice.key ? { ...l, quantity: Math.min(l.quantity + 1, choice.stock, 20) } : l,
				);
			}
			return [...prev, { product: choice, quantity: 1 }];
		});
	}

	const setQty = (key, q) =>
		setLines((prev) => prev.map((l) => (l.product.key === key ? { ...l, quantity: q } : l)).filter((l) => l.quantity > 0));
	const set = (k) => (e) => setCustomer((c) => ({ ...c, [k]: e.target.value }));
	const subtotal = lines.reduce((n, l) => n + l.product.price * l.quantity, 0);
	const deliveryPaisa = Math.max(0, Math.round(Number(deliveryRs || 0) * 100));

	async function handleSubmit(e) {
		e.preventDefault();
		if (lines.length === 0) return setError("Add at least one product");
		setBusy(true);
		setError("");
		try {
			const d = await createManualOrder({
				items: lines.map((l) => ({ productId: l.product.productId, variantId: l.product.variantId, quantity: l.quantity })),
				customer,
				paid,
				deliveryFee: deliveryPaisa,
			});
			router.push(`/dashboard/orders/${d.order.id}`);
		} catch (err) {
			setError(err.message);
			setBusy(false);
		}
	}

	return (
		<form onSubmit={handleSubmit} className="space-y-6">
			<PageHeader
				title="Create order"
				description="For phone, WhatsApp or in-person sales. Stock is reserved just like an online order."
				back={{ href: "/dashboard/orders", label: "Orders" }}
			/>
			<Alert tone="error">{error}</Alert>

			<div className="grid gap-6 lg:grid-cols-[1fr_340px]">
				<div className="space-y-6">
					<Card>
						<CardHeader title="Products" />
						<div className="space-y-4 p-5">
							<Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products to add..." aria-label="Search products" />
							<div className="grid gap-2 sm:grid-cols-2">
								{results.map((p) => (
									<button
										key={p.key}
										type="button"
										onClick={() => add(p)}
										disabled={p.stock === 0 || !p.isActive}
										className="flex items-center gap-3 rounded-lg border border-zinc-200 p-2.5 text-left hover:border-brand-300 hover:bg-brand-50/40 disabled:opacity-50"
									>
										<span className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-zinc-100">
											{p.image && (
												// eslint-disable-next-line @next/next/no-img-element
												<img src={p.image} alt="" className="h-full w-full object-cover" />
											)}
										</span>
										<span className="min-w-0 flex-1">
											<span className="block truncate text-sm font-medium">{p.name}</span>
											<span className="block text-xs text-zinc-500">
												{formatRs(p.price)} · {p.stock === 0 ? "Out of stock" : `${p.stock} in stock`}
											</span>
										</span>
										<Icon name="plus" className="h-4 w-4 text-zinc-400" />
									</button>
								))}
							</div>
							{lines.length > 0 && (
								<ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
									{lines.map((l) => (
										<li key={l.product.key} className="flex items-center gap-3 px-4 py-3">
											<span className="min-w-0 flex-1 truncate text-sm font-medium">{l.product.name}</span>
											<input
												type="number"
												min={0}
												max={Math.min(l.product.stock, 20)}
												value={l.quantity}
												onChange={(e) => setQty(l.product.key, Math.min(Number(e.target.value) || 0, l.product.stock, 20))}
												aria-label={`Quantity of ${l.product.name}`}
												className="h-8 w-16 rounded-md border border-zinc-300 px-2 text-sm"
											/>
											<span className="w-24 text-right text-sm font-medium">{formatRs(l.product.price * l.quantity)}</span>
											<button type="button" onClick={() => setQty(l.product.key, 0)} aria-label="Remove" className="text-zinc-400 hover:text-red-600">
												<Icon name="trash" className="h-4 w-4" />
											</button>
										</li>
									))}
								</ul>
							)}
						</div>
					</Card>

					<Card>
						<CardHeader title="Customer" />
						<div className="grid gap-4 p-5 sm:grid-cols-2">
							<Field label="Full name" htmlFor="m-name"><Input id="m-name" required minLength={2} value={customer.name} onChange={set("name")} /></Field>
							<Field label="Phone" htmlFor="m-phone"><Input id="m-phone" required value={customer.phone} onChange={set("phone")} placeholder="03001234567" /></Field>
							<Field label="Address" htmlFor="m-address" className="sm:col-span-2"><Input id="m-address" required minLength={5} value={customer.address} onChange={set("address")} /></Field>
							<Field label="City" htmlFor="m-city"><Input id="m-city" required minLength={2} value={customer.city} onChange={set("city")} /></Field>
							<Field label="Email" htmlFor="m-email" optional><Input id="m-email" type="email" value={customer.email} onChange={set("email")} /></Field>
							<Field label="Notes" htmlFor="m-notes" optional className="sm:col-span-2"><Textarea id="m-notes" rows={2} value={customer.notes} onChange={set("notes")} /></Field>
						</div>
					</Card>
				</div>

				<Card className="h-fit p-5 lg:sticky lg:top-24">
					<p className="text-sm font-semibold">Summary</p>
					<dl className="mt-4 space-y-2 text-sm">
						<div className="flex justify-between"><dt className="text-zinc-500">Subtotal</dt><dd>{formatRs(subtotal)}</dd></div>
						<div className="flex items-center justify-between gap-3">
							<dt className="text-zinc-500">Delivery (Rs)</dt>
							<dd><input type="number" min={0} value={deliveryRs} onChange={(e) => setDeliveryRs(e.target.value)} aria-label="Delivery charge" className="h-8 w-24 rounded-md border border-zinc-300 px-2 text-right text-sm" /></dd>
						</div>
						<div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatRs(subtotal + deliveryPaisa)}</dd></div>
					</dl>
					<div className="mt-5">
						<Checkbox
							label="Payment already received"
							description="Tick if the customer paid you (cash or bank transfer). Otherwise it is cash on delivery."
							checked={paid}
							onChange={(e) => setPaid(e.target.checked)}
						/>
					</div>
					<Button type="submit" className="mt-5 w-full" loading={busy} disabled={lines.length === 0}>
						Create order
					</Button>
				</Card>
			</div>
		</form>
	);
}
