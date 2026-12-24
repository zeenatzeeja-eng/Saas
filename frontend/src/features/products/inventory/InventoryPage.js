"use client";

import { Alert, PageHeader } from "@/components/ui";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { listProducts, updateProduct } from "../productsApi";
import { formatRs } from "../productStatus";
import { Pagination } from "../Pagination";
import { useDebouncedValue } from "../useDebouncedValue";

const PAGE_SIZE = 20;

const rowButton =
	"rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100";

export function InventoryPage() {
	const [products, setProducts] = useState(null);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(1);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [query, setQuery] = useState("");
	// Dashboard links can open this page pre-filtered (?stock=out|low).
	const searchParams = useSearchParams();
	const [stockFilter, setStockFilter] = useState(() =>
		["in", "low", "out"].includes(searchParams.get("stock")) ? searchParams.get("stock") : "all",
	);
	const [reloadKey, setReloadKey] = useState(0);
	const [editing, setEditing] = useState(null); // { id, value }
	const search = useDebouncedValue(query.trim());

	// Search and stock filter run on the server, one page at a time.
	useEffect(() => {
		let cancelled = false;
		listProducts({
			q: search,
			stock: stockFilter === "all" ? "" : stockFilter,
			page,
			limit: PAGE_SIZE,
		})
			.then((data) => {
				if (cancelled) return;
				// Changing stock can move the last item out of an "in/out" filter page.
				if (data.products.length === 0 && page > 1) {
					setPage(page - 1);
					return;
				}
				setProducts(data.products);
				setTotal(data.total);
				setError("");
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, [reloadKey, search, stockFilter, page]);

	// One row per product, or one per variant for products with options.
	const visible = (products ?? []).flatMap((p) =>
		p.variants?.length
			? p.variants.map((v) => ({
					key: `${p.id}:${v.id}`,
					product: p,
					variant: v,
					name: `${p.name} — ${v.title}`,
					sku: v.sku,
					stock: v.stock,
					price: v.price,
					off: !v.isActive,
				}))
			: [{ key: p.id, product: p, variant: null, name: p.name, sku: p.sku, stock: p.stock, price: p.price }],
	);

	async function saveStock(row) {
		const value = Number(editing.value);
		if (!Number.isInteger(value) || value < 0) {
			setError("Stock must be a whole number, 0 or more");
			return;
		}
		const body = new FormData();
		if (row.variant) {
			// Variant stock: send all variants back with this one changed.
			const variants = row.product.variants.map((v) => ({
				id: v.id,
				values: v.values,
				price: v.price,
				comparePrice: v.comparePrice,
				sku: v.sku ?? "",
				isActive: v.isActive,
				stock: v.id === row.variant.id ? value : v.stock,
			}));
			body.append("options", JSON.stringify(row.product.options));
			body.append("variants", JSON.stringify(variants));
		} else {
			body.append("stock", String(value));
		}
		setError("");
		try {
			await updateProduct(row.product.id, body);
			setEditing(null);
			setNotice(`"${row.name}" stock updated`);
			setReloadKey((k) => k + 1);
		} catch (err) {
			setError(err.message);
		}
	}

	return (
		<div className="space-y-5">
			<PageHeader
				title="Inventory"
				description="See and update how many units of each product you have in stock."
			/>

			<Alert tone="success" onDismiss={() => setNotice("")}>
				{notice}
			</Alert>
			<Alert tone="error">{error}</Alert>

			<div className="grid gap-2 md:grid-cols-[2fr_1fr]">
				<input
					type="search"
					value={query}
					onChange={(e) => {
						setQuery(e.target.value);
						setPage(1);
					}}
					placeholder="Search by product name..."
					className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
				/>
				<select
					aria-label="Stock filter"
					value={stockFilter}
					onChange={(e) => {
						setStockFilter(e.target.value);
						setPage(1);
					}}
					className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
				>
					<option value="all">All stock</option>
					<option value="in">In stock</option>
					<option value="low">Low stock (5 or less)</option>
					<option value="out">Out of stock</option>
				</select>
			</div>

			{products === null && !error && (
				<p className="text-sm text-zinc-500">Loading inventory...</p>
			)}

			{products !== null && (
				<section className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-sm">
					{visible.length === 0 ? (
						<p className="px-4 py-16 text-center text-sm text-zinc-500">
							No products to show.
						</p>
					) : (
						<table className="w-full text-left text-sm">
							<thead className="border-b border-zinc-200 text-xs text-zinc-500">
								<tr>
									<th className="px-4 py-3 font-medium">Product</th>
									<th className="px-4 py-3 font-medium">SKU</th>
									<th className="px-4 py-3 font-medium">Available</th>
									<th className="px-4 py-3 font-medium">Price</th>
									<th className="px-4 py-3 font-medium">Availability</th>
									<th className="px-4 py-3 font-medium">Action</th>
								</tr>
							</thead>
							<tbody>
								{visible.map((p) => {
									const isEditing = editing?.id === p.key;
									return (
										<tr
											key={p.key}
											className={`border-b border-zinc-200 last:border-b-0 ${p.off ? "text-zinc-400" : ""}`}
										>
											<td className="px-4 py-3 font-medium">
												{p.name}
												{p.off && <span className="ml-2 text-xs font-normal">(not sold)</span>}
											</td>
											<td className="px-4 py-3 font-mono text-xs text-zinc-500">
												{p.sku ?? "—"}
											</td>
											<td className="px-4 py-3">
												{isEditing ? (
													<input
														type="number"
														min={0}
														step={1}
														aria-label={`New stock for ${p.name}`}
														value={editing.value}
														onChange={(e) =>
															setEditing({ id: p.key, value: e.target.value })
														}
														className="w-24 rounded border border-zinc-300 bg-white px-2 py-1 text-sm"
													/>
												) : (
													<span className="font-medium">{p.stock}</span>
												)}
											</td>
											<td className="px-4 py-3">{formatRs(p.price)}</td>
											<td className="px-4 py-3">
												{p.stock > 0 ? (
													<span className="rounded-full border border-green-300 bg-green-50 px-2 py-0.5 text-xs text-green-700">
														In stock
													</span>
												) : (
													<span className="rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-xs text-red-700">
														Out of stock
													</span>
												)}
											</td>
											<td className="px-4 py-3">
												{isEditing ? (
													<div className="flex gap-2">
														<button
															type="button"
															onClick={() => saveStock(p)}
															className={rowButton}
														>
															Save
														</button>
														<button
															type="button"
															onClick={() => setEditing(null)}
															className={rowButton}
														>
															Cancel
														</button>
													</div>
												) : (
													<button
														type="button"
														onClick={() =>
															setEditing({ id: p.key, value: String(p.stock) })
														}
														className={rowButton}
													>
														Update stock
													</button>
												)}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					)}
				</section>
			)}
			{products !== null && (
				<Pagination
					page={page}
					limit={PAGE_SIZE}
					total={total}
					onPageChange={setPage}
				/>
			)}
		</div>
	);
}
