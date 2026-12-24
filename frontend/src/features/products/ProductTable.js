"use client";

import { formatRs } from "./productStatus";

const actionButton =
	"rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100";

const deleteButton =
	"rounded-lg border border-red-300 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50";

function Thumb({ product }) {
	const url = product.images?.[0]?.url;
	if (url) {
		return (
			// eslint-disable-next-line @next/next/no-img-element
			<img
				src={url}
				alt={product.name}
				className="h-12 w-12 shrink-0 rounded-lg object-cover"
			/>
		);
	}
	return (
		<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-300 text-sm text-zinc-500">
			{product.name.charAt(0).toUpperCase()}
		</div>
	);
}

function StockText({ stock }) {
	if (stock === 0) return <span className="text-red-600">Out of stock</span>;
	return <span>{stock} in stock</span>;
}

export function ProductTable({
	products,
	categories,
	onEdit,
	onDelete,
	onToggleActive,
}) {
	const categoryName = (id) => categories.find((c) => c.id === id)?.name ?? "";

	return (
		<>
			{/* Bari screen: table */}
			<div className="hidden overflow-x-auto md:block">
				<table className="w-full text-left text-sm">
					<thead className="border-b border-zinc-200 text-xs text-zinc-500">
						<tr>
							<th className="px-4 py-3 font-medium">Product</th>
							<th className="px-4 py-3 font-medium">Price</th>
							<th className="px-4 py-3 font-medium">Stock</th>
							<th className="px-4 py-3 font-medium">Status</th>
							<th className="px-4 py-3 font-medium"></th>
						</tr>
					</thead>
					<tbody>
						{products.map((p) => (
							<tr
								key={p.id}
								className="border-b border-zinc-200 last:border-b-0"
							>
								<td className="px-4 py-3">
									<div className="flex items-center gap-3">
										<Thumb product={p} />
										<div className="min-w-0">
											<p className="truncate font-medium">{p.name}</p>
											<p className="text-xs text-zinc-500">
												{categoryName(p.categoryId)}
											</p>
										</div>
									</div>
								</td>
								<td className="px-4 py-3 font-medium">{formatRs(p.price)}</td>
								<td className="px-4 py-3">
									<StockText stock={p.stock} />
								</td>
								<td className="px-4 py-3">
									<label className="flex items-center gap-2 text-sm">
										<input
											type="checkbox"
											role="switch"
											aria-label={`Active: ${p.name}`}
											checked={p.isActive}
											onChange={() => onToggleActive(p)}
										/>
										{p.isActive ? "Active" : "Inactive"}
									</label>
								</td>
								<td className="px-4 py-3">
									<div className="flex justify-end gap-2">
										<button
											type="button"
											onClick={() => onEdit(p)}
											className={actionButton}
										>
											Edit
										</button>
										<button
											type="button"
											onClick={() => onDelete(p)}
											aria-label={`Delete ${p.name}`}
											className={deleteButton}
										>
											Delete
										</button>
									</div>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>

			{/* Chhoti screen: cards */}
			<ul className="space-y-3 md:hidden">
				{products.map((p) => (
					<li
						key={p.id}
						className="rounded-xl border border-zinc-200 bg-white shadow-sm p-4"
					>
						<div className="flex items-start gap-3">
							<Thumb product={p} />
							<div className="min-w-0 flex-1">
								<p className="truncate font-medium">{p.name}</p>
								<p className="text-xs text-zinc-500">
									{categoryName(p.categoryId)}
									{p.sku ? ` · ${p.sku}` : ""}
								</p>
								<div className="mt-2 flex items-center justify-between text-sm">
									<span className="font-medium">{formatRs(p.price)}</span>
									<StockText stock={p.stock} />
								</div>
								<div className="mt-3 flex items-center justify-between gap-2">
									<label className="flex items-center gap-2 text-sm">
										<input
											type="checkbox"
											role="switch"
											aria-label={`Active: ${p.name}`}
											checked={p.isActive}
											onChange={() => onToggleActive(p)}
										/>
										{p.isActive ? "Active" : "Inactive"}
									</label>
									<div className="flex gap-2">
										<button
											type="button"
											onClick={() => onEdit(p)}
											className={actionButton}
										>
											Edit
										</button>
										<button
											type="button"
											onClick={() => onDelete(p)}
											aria-label={`Delete ${p.name}`}
											className={deleteButton}
										>
											Delete
										</button>
									</div>
								</div>
							</div>
						</div>
					</li>
				))}
			</ul>
		</>
	);
}
