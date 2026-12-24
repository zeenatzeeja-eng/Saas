"use client";

import { useState } from "react";
import { Button, Card, CardHeader, Select, Switch, cx } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";

const MAX_OPTIONS = 3;
const MAX_VARIANTS = 100;

// Every combination of option values: [["Ruby","Mini"], ["Ruby","Full"], ...]
function combinations(options) {
	return options.reduce(
		(acc, o) => acc.flatMap((prefix) => o.values.map((v) => [...prefix, v])),
		[[]],
	);
}

const titleOf = (values) => values.join(" / ");

// Rebuilds the variant rows after options change, keeping what the seller typed.
export function syncVariants(options, rows, defaults) {
	const usable = options.filter((o) => o.name.trim() && o.values.length);
	if (usable.length === 0) return [];
	const byTitle = new Map(rows.map((r) => [titleOf(r.values), r]));
	return combinations(usable)
		.slice(0, MAX_VARIANTS)
		.map((values) => {
			const old = byTitle.get(titleOf(values));
			return old ?? { values, price: defaults.price, comparePrice: "", stock: defaults.stock, sku: "", isActive: true };
		});
}

export function ValueChips({ values, onChange, idPrefix }) {
	const [text, setText] = useState("");
	function addValue(raw) {
		const parts = raw.split(",").map((v) => v.trim()).filter(Boolean);
		const next = [...values];
		for (const p of parts) if (!next.includes(p) && next.length < 20) next.push(p.slice(0, 30));
		onChange(next);
		setText("");
	}
	return (
		<div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 shadow-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
			{values.map((v) => (
				<span key={v} className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
					{v}
					<button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="text-zinc-400 hover:text-red-600">
						×
					</button>
				</span>
			))}
			<input
				id={`${idPrefix}-values`}
				value={text}
				onChange={(e) => setText(e.target.value)}
				onKeyDown={(e) => {
					if ((e.key === "Enter" || e.key === ",") && text.trim()) {
						e.preventDefault();
						addValue(text);
					} else if (e.key === "Backspace" && !text && values.length) {
						onChange(values.slice(0, -1));
					}
				}}
				onBlur={() => text.trim() && addValue(text)}
				placeholder={values.length ? "Add more..." : "Type a value and press Enter"}
				className="min-w-32 flex-1 border-0 bg-transparent p-0.5 text-sm outline-none"
			/>
		</div>
	);
}

// options: [{ name, values }], rows: [{ values, price, comparePrice, stock, sku, isActive }] (Rs as text)
export function VariantsEditor({ enabled, onToggle, options, setOptions, rows, setRows, attributes, defaults }) {
	const [bulkPrice, setBulkPrice] = useState("");
	const [bulkStock, setBulkStock] = useState("");

	function changeOptions(next) {
		setOptions(next);
		setRows((prev) => syncVariants(next, prev, defaults));
	}

	const setRow = (i, patch) => setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));
	const unusedAttributes = attributes.filter((a) => !options.some((o) => o.name.toLowerCase() === a.name.toLowerCase()));

	return (
		<Card>
			<CardHeader title="Variants" description="Sell one product in different shades, sizes or scents, each with its own price and stock." />
			<div className="space-y-5 p-5">
				<Switch
					label="This product has options"
					description="For example Shade: Ruby, Nude, Coral or Size: 30ml, 50ml."
					checked={enabled}
					onChange={(on) => {
						onToggle(on);
						if (on && options.length === 0) changeOptions([{ name: "", values: [] }]);
					}}
				/>

				{enabled && (
					<>
						<div className="space-y-3">
							{options.map((o, i) => (
								<div key={i} className="grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50/60 p-3 sm:grid-cols-[180px_1fr_auto]">
									<input
										value={o.name}
										onChange={(e) => changeOptions(options.map((x, j) => (j === i ? { ...x, name: e.target.value.slice(0, 30) } : x)))}
										placeholder="Option name, e.g. Shade"
										aria-label={`Option ${i + 1} name`}
										list="saved-attributes"
										className="h-9 rounded-lg border border-zinc-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
									/>
									<ValueChips
										idPrefix={`opt-${i}`}
										values={o.values}
										onChange={(values) => changeOptions(options.map((x, j) => (j === i ? { ...x, values } : x)))}
									/>
									<Button size="icon" variant="ghost" aria-label="Remove option" onClick={() => changeOptions(options.filter((_, j) => j !== i))}>
										<Icon name="trash" className="h-4 w-4" />
									</Button>
								</div>
							))}
							<datalist id="saved-attributes">
								{attributes.map((a) => <option key={a.name} value={a.name} />)}
							</datalist>
							<div className="flex flex-wrap gap-2">
								{options.length < MAX_OPTIONS && (
									<Button size="sm" variant="secondary" onClick={() => changeOptions([...options, { name: "", values: [] }])}>
										<Icon name="plus" className="h-4 w-4" />
										Add option
									</Button>
								)}
								{options.length < MAX_OPTIONS && unusedAttributes.length > 0 && (
									<Select
										value=""
										onChange={(e) => {
											const a = attributes.find((x) => x.name === e.target.value);
											if (!a) return;
											const blankIndex = options.findIndex((o) => !o.name.trim() && o.values.length === 0);
											const next = blankIndex >= 0
												? options.map((o, j) => (j === blankIndex ? { name: a.name, values: [...a.values] } : o))
												: [...options, { name: a.name, values: [...a.values] }];
											changeOptions(next);
										}}
										className="h-8 w-auto text-xs"
										aria-label="Use a saved attribute"
									>
										<option value="">+ Use saved attribute</option>
										{unusedAttributes.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
									</Select>
								)}
							</div>
						</div>

						{rows.length > 0 && (
							<div className="space-y-3">
								<div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
									<span>Set for all:</span>
									<input value={bulkPrice} onChange={(e) => setBulkPrice(e.target.value)} placeholder="Price Rs" type="number" min={0} className="h-8 w-24 rounded-md border border-zinc-300 px-2 text-sm" aria-label="Price for all variants" />
									<Button size="sm" variant="secondary" disabled={!bulkPrice} onClick={() => setRows((prev) => prev.map((r) => ({ ...r, price: bulkPrice })))}>Apply price</Button>
									<input value={bulkStock} onChange={(e) => setBulkStock(e.target.value)} placeholder="Stock" type="number" min={0} className="h-8 w-20 rounded-md border border-zinc-300 px-2 text-sm" aria-label="Stock for all variants" />
									<Button size="sm" variant="secondary" disabled={bulkStock === ""} onClick={() => setRows((prev) => prev.map((r) => ({ ...r, stock: bulkStock })))}>Apply stock</Button>
								</div>
								<div className="overflow-x-auto rounded-lg border border-zinc-200">
									<table className="w-full text-left text-sm">
										<thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
											<tr>
												<th className="px-3 py-2 font-medium">Variant</th>
												<th className="px-3 py-2 font-medium">Price (Rs)</th>
												<th className="px-3 py-2 font-medium">Sale from (Rs)</th>
												<th className="px-3 py-2 font-medium">Stock</th>
												<th className="px-3 py-2 font-medium">SKU</th>
												<th className="px-3 py-2 font-medium">On</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-zinc-100">
											{rows.map((r, i) => {
												const cell = "h-8 rounded-md border border-zinc-300 px-2 text-sm focus:border-brand-500 focus:outline-none";
												return (
													<tr key={titleOf(r.values)} className={cx(!r.isActive && "bg-zinc-50 text-zinc-400")}>
														<td className="whitespace-nowrap px-3 py-2 font-medium">{titleOf(r.values)}</td>
														<td className="px-3 py-2"><input type="number" min={0} step="0.01" value={r.price} onChange={(e) => setRow(i, { price: e.target.value })} className={`${cell} w-24`} aria-label={`Price ${titleOf(r.values)}`} /></td>
														<td className="px-3 py-2"><input type="number" min={0} step="0.01" value={r.comparePrice} onChange={(e) => setRow(i, { comparePrice: e.target.value })} className={`${cell} w-24`} placeholder="—" aria-label={`Compare price ${titleOf(r.values)}`} /></td>
														<td className="px-3 py-2"><input type="number" min={0} step="1" value={r.stock} onChange={(e) => setRow(i, { stock: e.target.value })} className={`${cell} w-20`} aria-label={`Stock ${titleOf(r.values)}`} /></td>
														<td className="px-3 py-2"><input value={r.sku} onChange={(e) => setRow(i, { sku: e.target.value })} className={`${cell} w-28 font-mono uppercase`} maxLength={40} aria-label={`SKU ${titleOf(r.values)}`} /></td>
														<td className="px-3 py-2"><input type="checkbox" checked={r.isActive} onChange={(e) => setRow(i, { isActive: e.target.checked })} className="h-4 w-4 accent-brand-600" aria-label={`Sell ${titleOf(r.values)}`} /></td>
													</tr>
												);
											})}
										</tbody>
									</table>
								</div>
								<p className="text-xs text-zinc-500">
									{rows.length} variant{rows.length === 1 ? "" : "s"}. Untick “On” for combinations you don&apos;t sell.
								</p>
							</div>
						)}
					</>
				)}
			</div>
		</Card>
	);
}

// Rows (Rs text) -> API variants (paisa). Returns { variants } or { error }.
export function rowsToVariants(rows) {
	const variants = [];
	for (const r of rows) {
		const title = titleOf(r.values);
		const price = Number(r.price);
		if (r.price === "" || !Number.isFinite(price) || price < 0) return { error: `${title}: enter a price` };
		const compare = r.comparePrice === "" ? null : Number(r.comparePrice);
		if (compare !== null && (!Number.isFinite(compare) || compare <= price)) {
			return { error: `${title}: sale-from price must be higher than the price` };
		}
		const stock = Number(r.stock === "" ? 0 : r.stock);
		if (!Number.isInteger(stock) || stock < 0) return { error: `${title}: stock must be a whole number` };
		variants.push({
			...(r.id ? { id: r.id } : {}),
			values: r.values,
			price: Math.round(price * 100),
			comparePrice: compare === null ? null : Math.round(compare * 100),
			stock,
			sku: r.sku.trim(),
			isActive: r.isActive,
		});
	}
	return { variants };
}

// API variants (paisa) -> rows (Rs text)
export function variantsToRows(variants) {
	return variants.map((v) => ({
		id: v.id,
		values: v.values,
		price: String(v.price / 100),
		comparePrice: v.comparePrice ? String(v.comparePrice / 100) : "",
		stock: String(v.stock),
		sku: v.sku ?? "",
		isActive: v.isActive,
	}));
}
