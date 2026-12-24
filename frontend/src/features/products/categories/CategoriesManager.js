"use client";

import { Alert, Button, PageHeader } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
	listCategories,
	updateCategory,
} from "@/features/categories/categoriesApi";
import { CategoryForm } from "@/features/categories/CategoryForm";
import { DeleteCategoryDialog } from "@/features/categories/DeleteCategoryDialog";
import { CategoryRow } from "./CategoryRow";

export function CategoriesManager() {
	const router = useRouter();
	const [tree, setTree] = useState(null);
	const [error, setError] = useState("");
	const [reloadKey, setReloadKey] = useState(0);
	const [search, setSearch] = useState("");
	const [notice, setNotice] = useState("");
	const [formState, setFormState] = useState(null); // null ya { category, defaultParentId }
	const [toDelete, setToDelete] = useState(null);

	useEffect(() => {
		let cancelled = false;
		listCategories()
			.then((data) => {
				if (cancelled) return;
				setTree(data.categories);
				setError("");
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, [reloadKey]);

	function reload(message) {
		setNotice(message ?? "");
		setFormState(null);
		setToDelete(null);
		setReloadKey((k) => k + 1);
	}

	async function handleToggleVisible(category) {
		setError("");
		setNotice("");
		const body = new FormData();
		body.append("isActive", String(!category.isActive));
		try {
			await updateCategory(category.id, body);
			reload(`"${category.name}" ${category.isActive ? "hidden" : "visible"}`);
		} catch (err) {
			setError(err.message);
		}
	}

	function handleViewProducts(category) {
		router.push(`/dashboard/products?categoryId=${category.id}`);
	}

	const parents = (tree ?? []).map((n) => ({ id: n.id, name: n.name }));

	const q = search.trim().toLowerCase();
	const filtered = (tree ?? [])
		.map((parent) => {
			const kids = parent.children.filter((c) =>
				c.name.toLowerCase().includes(q),
			);
			const parentMatch = parent.name.toLowerCase().includes(q);
			if (!q || parentMatch) return { ...parent, children: parent.children };
			if (kids.length > 0) return { ...parent, children: kids };
			return null;
		})
		.filter(Boolean);

	return (
		<div className="space-y-5">
			<PageHeader
				title="Categories"
				description="Categories help customers browse your store. Subcategories stay under their parent."
				actions={
					<Button onClick={() => setFormState({ category: null, defaultParentId: "" })}>
						<Icon name="plus" className="h-4 w-4" />
						New category
					</Button>
				}
			/>

			<Alert tone="success" onDismiss={() => setNotice("")}>
				{notice}
			</Alert>
			<Alert tone="error">{error}</Alert>

			<input
				type="search"
				value={search}
				onChange={(e) => setSearch(e.target.value)}
				placeholder="Search categories..."
				className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
			/>

			{!tree && !error && (
				<p className="text-sm text-zinc-500">Loading categories...</p>
			)}

			{tree && tree.length > 0 && (
				<p className="text-sm text-zinc-500">
					{filtered.length} of {tree.length} main categories
				</p>
			)}

			{tree && tree.length === 0 && (
				<p className="py-12 text-center text-sm text-zinc-500">
					No categories yet. Click &quot;New category&quot; to create your first
					one.
				</p>
			)}

			{tree && tree.length > 0 && filtered.length === 0 && (
				<p className="py-8 text-center text-sm text-zinc-500">
					No categories match &quot;{search.trim()}&quot;.
				</p>
			)}

			{filtered.length > 0 && (
				<ul className="space-y-3">
					{filtered.map((parent) => (
						<li
							key={parent.id}
							className="rounded-xl border border-zinc-200 bg-white shadow-sm"
						>
							<CategoryRow
								category={parent}
								onEdit={(c) => setFormState({ category: c })}
								onAddSub={(c) =>
									setFormState({ category: null, defaultParentId: c.id })
								}
								onToggleVisible={handleToggleVisible}
								onViewProducts={handleViewProducts}
								onDelete={(c) => {
									setNotice("");
									setToDelete(c);
								}}
							/>
							{parent.children.length > 0 && (
								<ul className="divide-y divide-zinc-200 border-t border-zinc-200">
									{parent.children.map((child) => (
										<li key={child.id}>
											<CategoryRow
												category={child}
												isChild
												onEdit={(c) => setFormState({ category: c })}
												onAddSub={() => {}}
												onToggleVisible={handleToggleVisible}
												onViewProducts={handleViewProducts}
								onDelete={(c) => {
									setNotice("");
									setToDelete(c);
								}}
											/>
										</li>
									))}
								</ul>
							)}
						</li>
					))}
				</ul>
			)}

			{formState && (
				<CategoryForm
					key={formState.category?.id ?? `new-${formState.defaultParentId}`}
					category={formState.category}
					parents={parents}
					defaultParentId={formState.defaultParentId}
					onSaved={reload}
					onClose={() => setFormState(null)}
				/>
			)}

			{toDelete && (
				<DeleteCategoryDialog
					category={toDelete}
					onDeleted={reload}
					onClose={() => setToDelete(null)}
				/>
			)}
		</div>
	);
}
