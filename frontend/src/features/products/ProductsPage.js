"use client";

import { Alert, Button, PageHeader } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { listCategories } from "@/features/categories/categoriesApi";
import { flattenCategories } from "@/features/categories/flattenCategories";
import { listProducts, deleteProduct, updateProduct } from "./productsApi";
import { ProductTable } from "./ProductTable";
import { Pagination } from "./Pagination";
import { useDebouncedValue } from "./useDebouncedValue";

const PAGE_SIZE = 20;

export function ProductsPage() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const [products, setProducts] = useState(null);
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(1);
	const [categories, setCategories] = useState([]);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [reloadKey, setReloadKey] = useState(0);
	const [query, setQuery] = useState("");
	const [categoryFilter, setCategoryFilter] = useState(
		searchParams.get("categoryId") ?? "",
	);
	const [stockFilter, setStockFilter] = useState(searchParams.get("stock") ?? "");
	const [statusFilter, setStatusFilter] = useState("");
	const [saleOnly, setSaleOnly] = useState(false);
	const search = useDebouncedValue(query.trim());

	// Categories only change on other screens, so load them once.
	useEffect(() => {
		let cancelled = false;
		listCategories()
			.then((c) => {
				if (!cancelled) setCategories(flattenCategories(c.categories));
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	// Search and filters run on the server, one page at a time.
	useEffect(() => {
		let cancelled = false;
		listProducts({
			categoryId: categoryFilter,
			q: search,
			stock: stockFilter,
			status: statusFilter,
			sale: saleOnly ? "1" : "",
			page,
			limit: PAGE_SIZE,
		})
			.then((p) => {
				if (cancelled) return;
				// A delete can empty the last page: step back one page.
				if (p.products.length === 0 && page > 1) {
					setPage(page - 1);
					return;
				}
				setProducts(p.products);
				setTotal(p.total);
				setError("");
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, [reloadKey, categoryFilter, search, stockFilter, statusFilter, saleOnly, page]);

	async function handleDelete(product) {
		if (
			!window.confirm(
				`Delete "${product.name}"? Its images will also be removed.`,
			)
		)
			return;
		try {
			await deleteProduct(product.id);
			setNotice(`"${product.name}" deleted`);
			setReloadKey((k) => k + 1);
		} catch (err) {
			setError(err.message);
		}
	}

	async function handleToggleActive(product) {
		const body = new FormData();
		body.append("isActive", String(!product.isActive));
		try {
			await updateProduct(product.id, body);
			setReloadKey((k) => k + 1);
		} catch (err) {
			setError(err.message);
		}
	}

	const visible = products ?? [];
	const filtering = Boolean(search || categoryFilter || stockFilter || statusFilter || saleOnly);

	return (
		<div className="space-y-5">
			<PageHeader
				title="Products"
				description="Manage your catalogue, pricing and product availability."
				actions={
					<Button href="/dashboard/products/new">
						<Icon name="plus" className="h-4 w-4" />
						Add product
					</Button>
				}
			/>

			<Alert tone="success" onDismiss={() => setNotice("")}>
				{notice}
			</Alert>
			<Alert tone="error">{error}</Alert>

			<div className="grid gap-2 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
				<input
					type="search"
					value={query}
					onChange={(e) => {
						setQuery(e.target.value);
						setPage(1);
					}}
					placeholder="Search by name..."
					className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
				/>
				<select
					aria-label="Category"
					value={categoryFilter}
					onChange={(e) => {
						setCategoryFilter(e.target.value);
						setPage(1);
					}}
					className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
				>
					<option value="">All categories</option>
					{categories.map((c) => (
						<option key={c.id} value={c.id}>
							{c.name}
						</option>
					))}
				</select>
				<select
					aria-label="Stock"
					value={stockFilter}
					onChange={(e) => {
						setStockFilter(e.target.value);
						setPage(1);
					}}
					className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
				>
					<option value="">All stock</option>
					<option value="in">In stock</option>
					<option value="low">Low stock (5 or less)</option>
					<option value="out">Out of stock</option>
				</select>
				<select
					aria-label="Status"
					value={statusFilter}
					onChange={(e) => {
						setStatusFilter(e.target.value);
						setPage(1);
					}}
					className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
				>
					<option value="">All statuses</option>
					<option value="active">Visible in store</option>
					<option value="hidden">Hidden</option>
				</select>
				<label className="flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm">
					<input
						type="checkbox"
						checked={saleOnly}
						onChange={(e) => {
							setSaleOnly(e.target.checked);
							setPage(1);
						}}
						className="h-4 w-4 accent-brand-600"
					/>
					On sale
				</label>
			</div>

			{products === null && !error && (
				<p className="text-sm text-zinc-500">Loading products...</p>
			)}

			{products !== null && (
				<>
					<p className="text-sm text-zinc-500">
						{total} product{total === 1 ? "" : "s"}
					</p>
					<section className="rounded-xl border border-zinc-200 bg-white shadow-sm">
						{visible.length === 0 ? (
							<p className="px-4 py-16 text-center text-sm text-zinc-500">
								{filtering
									? "No products match these filters."
									: 'No products yet. Click "Add product" to create your first one.'}
							</p>
						) : (
							<ProductTable
								products={visible}
								categories={categories}
								onEdit={(p) => router.push(`/dashboard/products/${p.id}/edit`)}
								onDelete={handleDelete}
								onToggleActive={handleToggleActive}
							/>
						)}
					</section>
					<Pagination
						page={page}
						limit={PAGE_SIZE}
						total={total}
						onPageChange={setPage}
					/>
				</>
			)}
		</div>
	);
}
