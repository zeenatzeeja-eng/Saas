"use client";

import { useState } from "react";
import Link from "next/link";
import { MAX_QUANTITY, lineKey, useCart } from "./CartProvider";
import { formatPrice } from "../format";
import { sf } from "../sfClasses";

export function QuantityStepper({ value, max, onChange, label = "Quantity" }) {
	return (
		<div className={`inline-flex h-11 items-center rounded-[var(--sf-btn-radius)] border ${sf.border}`}>
			<button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label={`Decrease ${label}`} className="h-full w-10 text-lg disabled:opacity-30">
				−
			</button>
			<span className="w-8 text-center text-sm font-medium" aria-live="polite">
				{value}
			</span>
			<button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`Increase ${label}`} className="h-full w-10 text-lg disabled:opacity-30">
				+
			</button>
		</div>
	);
}

// First in-stock variant (or the first one) as the starting choice.
function startingValues(product) {
	const v = product.variants.find((x) => x.inStock) ?? product.variants[0];
	return v ? [...v.values] : [];
}

// Price, option buttons, stock and "Add to cart" on the product page.
export function ProductBuyBox({ slug, product }) {
	const { add, items } = useCart();
	const hasVariants = product.variants?.length > 0;
	const [picked, setPicked] = useState(() => (hasVariants ? startingValues(product) : []));
	const [quantity, setQuantity] = useState(1);
	const [added, setAdded] = useState(false);

	const variant = hasVariants ? product.variants.find((v) => v.values.every((x, i) => x === picked[i])) : null;
	const price = variant ? variant.price : product.price;
	const comparePrice = variant ? variant.comparePrice : product.comparePrice;
	const stock = hasVariants ? (variant?.stock ?? 0) : product.stock;
	const onSale = comparePrice && comparePrice > price;
	const inCart = items.find((i) => i.key === lineKey(product.id, variant?.id ?? null))?.quantity ?? 0;
	const max = Math.max(0, Math.min(stock, MAX_QUANTITY) - inCart);
	const unavailable = hasVariants && !variant;

	// Is there any sellable variant with this value, given the other choices?
	function available(optionIndex, value) {
		return product.variants.some(
			(v) => v.values[optionIndex] === value && v.inStock && v.values.every((x, i) => i === optionIndex || x === picked[i]),
		);
	}

	function choose(optionIndex, value) {
		setPicked((prev) => prev.map((x, i) => (i === optionIndex ? value : x)));
		setQuantity(1);
		setAdded(false);
	}

	function handleAdd() {
		add(
			{
				productId: product.id,
				variantId: variant?.id ?? null,
				variantTitle: variant?.title ?? null,
				name: product.name,
				price,
				image: product.images[0]?.url ?? null,
			},
			Math.min(quantity, max),
		);
		setQuantity(1);
		setAdded(true);
	}

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-baseline gap-3">
				<span className="text-2xl font-semibold">{formatPrice(price)}</span>
				{onSale && (
					<>
						<span className={`text-lg line-through ${sf.muted}`}>{formatPrice(comparePrice)}</span>
						<span className="rounded-full bg-[var(--sf-primary)] px-2.5 py-0.5 text-xs font-medium text-[var(--sf-on-primary)]">
							Save {Math.round((1 - price / comparePrice) * 100)}%
						</span>
					</>
				)}
			</div>

			{hasVariants &&
				product.options.map((option, oi) => (
					<fieldset key={option.name}>
						<legend className="mb-2 text-sm">
							<span className="font-medium">{option.name}:</span> <span className={sf.muted}>{picked[oi]}</span>
						</legend>
						<div className="flex flex-wrap gap-2">
							{option.values.map((value) => {
								const on = picked[oi] === value;
								const ok = available(oi, value);
								return (
									<button
										key={value}
										type="button"
										aria-pressed={on}
										onClick={() => choose(oi, value)}
										className={`min-w-12 rounded-[var(--sf-btn-radius)] border px-4 py-2 text-sm transition-colors ${
											on
												? "border-[var(--sf-primary)] bg-[var(--sf-primary)] text-[var(--sf-on-primary)]"
												: "border-[var(--sf-border)] hover:border-[var(--sf-text)]"
										} ${ok ? "" : "line-through opacity-50"}`}
									>
										{value}
									</button>
								);
							})}
						</div>
					</fieldset>
				))}

			<p className="flex items-center gap-2 text-sm">
				<span className={`h-2 w-2 rounded-full ${stock > 0 ? "bg-emerald-500" : "bg-red-500"}`} />
				{unavailable ? "This combination is not available" : stock > 0 ? (stock <= 5 ? `Only ${stock} left` : "In stock") : "Sold out"}
			</p>

			{stock > 0 && !unavailable ? (
				<div className="flex gap-3">
					<QuantityStepper value={Math.min(quantity, Math.max(max, 1))} max={Math.max(max, 1)} onChange={setQuantity} />
					<button type="button" onClick={handleAdd} disabled={max === 0} className={`${sf.button} flex-1`}>
						{max === 0 ? "All available units are in your cart" : "Add to cart"}
					</button>
				</div>
			) : (
				<button type="button" disabled className={`${sf.button} w-full py-4`}>
					Sold out
				</button>
			)}

			{added && (
				<p role="status" className="flex items-center justify-between rounded-[var(--sf-radius)] bg-[var(--sf-surface)] px-4 py-3 text-sm">
					<span>✓ Added to your cart</span>
					<Link href={`/${slug}/cart`} className="font-medium underline underline-offset-4">
						View cart & checkout
					</Link>
				</p>
			)}
		</div>
	);
}
