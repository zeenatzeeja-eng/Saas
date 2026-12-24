"use client";

export function CategoryRow({
	category,
	isChild,
	onEdit,
	onAddSub,
	onToggleVisible,
	onViewProducts,
	onDelete,
}) {
	const productCount = category.productCount ?? 0;
	const subCount = category.children?.length ?? 0;

	return (
		<div
			className={`flex flex-wrap items-center gap-3 p-4 ${isChild ? "pl-10" : ""}`}
		>
			{category.image ? (
				// eslint-disable-next-line @next/next/no-img-element
				<img
					src={category.image}
					alt={category.name}
					className="h-12 w-12 shrink-0 rounded-lg object-cover"
				/>
			) : (
				<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-300 text-sm text-zinc-500">
					{category.name.charAt(0).toUpperCase()}
				</div>
			)}

			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-2">
					<p className="truncate font-medium">{category.name}</p>
					{!category.isActive && (
						<span className="rounded-full border border-zinc-300 px-2 py-0.5 text-xs text-zinc-500">
							Hidden
						</span>
					)}
				</div>
				<p className="text-xs text-zinc-500">
					{isChild ? "Subcategory" : "Main category"} · {productCount} product
					{productCount === 1 ? "" : "s"}
					{!isChild &&
						` · ${subCount} subcategor${subCount === 1 ? "y" : "ies"}`}
				</p>
			</div>

			<div className="flex flex-wrap gap-2">
				<button
					type="button"
					onClick={() => onViewProducts(category)}
					className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100"
				>
					View products
				</button>
				<button
					type="button"
					onClick={() => onToggleVisible(category)}
					className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100"
				>
					{category.isActive ? "Hide" : "Show"}
				</button>
				<button
					type="button"
					onClick={() => onEdit(category)}
					className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100"
				>
					Edit
				</button>
				<button
					type="button"
					onClick={() => onDelete(category)}
					className="rounded-lg border border-red-300 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
				>
					Delete
				</button>
				{!isChild && (
					<button
						type="button"
						onClick={() => onAddSub(category)}
						className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs hover:bg-zinc-100"
					>
						+ Add subcategory
					</button>
				)}
			</div>
		</div>
	);
}
