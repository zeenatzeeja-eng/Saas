"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
	Alert,
	Button,
	Drawer,
	Field,
	Input,
	SegmentedControl,
	cx,
} from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { getProduct, listProducts } from "@/features/products/productsApi";
import { formatRs } from "@/features/products/productStatus";
import { useDebouncedValue } from "@/features/products/useDebouncedValue";
import { isSafeLink, relinkMenus, uniquePageSlug } from "../appearanceUtils";
import { PageFields, pageError, pageFormValue, toPage } from "../pages/PageFields";

export const LINK_TYPES = [
	{ value: "page", label: "Page", icon: <Icon name="page" className="h-4 w-4" /> },
	{ value: "category", label: "Category", icon: <Icon name="categories" className="h-4 w-4" /> },
	{ value: "product", label: "Product", icon: <Icon name="products" className="h-4 w-4" /> },
	{ value: "custom", label: "Link", icon: <Icon name="link" className="h-4 w-4" /> },
	{ value: "none", label: "Text", icon: <Icon name="text" className="h-4 w-4" /> },
];

// Radio-style row used by the page, category and product pickers.
function PickRow({ selected, onClick, thumb, title, subtitle, indent }) {
	return (
		<button
			type="button"
			role="radio"
			aria-checked={selected}
			onClick={onClick}
			className={cx(
				"flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
				indent && "ml-6 w-[calc(100%-1.5rem)]",
				selected
					? "border-brand-500 bg-brand-50 ring-1 ring-brand-500"
					: "border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50",
			)}
		>
			{thumb}
			<span className="min-w-0 flex-1">
				<span className="block truncate text-sm font-medium text-zinc-900">{title}</span>
				{subtitle && <span className="block truncate text-xs text-zinc-500">{subtitle}</span>}
			</span>
			{selected && <Icon name="check" className="h-4 w-4 text-brand-600" />}
		</button>
	);
}

function Thumb({ src, fallback }) {
	if (src) {
		// eslint-disable-next-line @next/next/no-img-element
		return <img src={src} alt="" className="h-9 w-9 shrink-0 rounded-md object-cover" />;
	}
	return (
		<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-xs font-semibold text-zinc-500">
			{fallback}
		</span>
	);
}

function PagePicker({ pages, mode, selectedSlug, onPickExisting, onNew, form, onFormChange, storeSlug }) {
	return (
		<div className="space-y-4">
			<div role="radiogroup" aria-label="Page" className="space-y-2">
				<PickRow
					selected={mode === "new"}
					onClick={onNew}
					thumb={
						<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-600">
							<Icon name="plus" className="h-4 w-4" />
						</span>
					}
					title="Create a new page"
					subtitle="Write it here, it is linked when you save"
				/>
				{pages.map((p) => (
					<PickRow
						key={p.slug}
						selected={mode === "existing" && selectedSlug === p.slug}
						onClick={() => onPickExisting(p)}
						thumb={<Thumb fallback={<Icon name="page" className="h-4 w-4" />} />}
						title={p.title}
						subtitle={`/pages/${p.slug}${p.published ? "" : " · Draft"}`}
					/>
				))}
			</div>

			{mode && (
				<div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4">
					<p className="mb-4 text-xs font-semibold uppercase tracking-wider text-zinc-500">
						{mode === "new" ? "New page" : "Page content"}
					</p>
					<PageFields
						value={form}
						onChange={onFormChange}
						storeSlug={storeSlug}
						idPrefix="menu-page"
					/>
				</div>
			)}
		</div>
	);
}

function CategoryPicker({ tree, selected, onPick }) {
	const [query, setQuery] = useState("");
	const q = query.trim().toLowerCase();
	const rows = tree.flatMap((parent) => [
		{ ...parent, isChild: false },
		...parent.children.map((c) => ({ ...c, isChild: true, parentName: parent.name })),
	]);
	const visible = rows.filter((c) => !q || c.name.toLowerCase().includes(q));

	if (tree.length === 0) {
		return (
			<Alert tone="info">
				You have no categories yet.{" "}
				<Link href="/dashboard/products/categories" className="font-medium underline">
					Create a category
				</Link>{" "}
				first, then link it here.
			</Alert>
		);
	}

	return (
		<div className="space-y-3">
			<Input
				type="search"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				placeholder="Search categories..."
				aria-label="Search categories"
			/>
			<div role="radiogroup" aria-label="Category" className="max-h-80 space-y-2 overflow-y-auto pr-1">
				{visible.map((c) => (
					<PickRow
						key={c.id}
						indent={c.isChild && !q}
						selected={selected === c.slug}
						onClick={() => onPick(c)}
						thumb={<Thumb src={c.image} fallback={c.name.charAt(0).toUpperCase()} />}
						title={c.name}
						subtitle={[
							c.isChild ? `in ${c.parentName}` : null,
							`${c.productCount ?? 0} product${c.productCount === 1 ? "" : "s"}`,
							c.isActive ? null : "Hidden",
						]
							.filter(Boolean)
							.join(" · ")}
					/>
				))}
				{visible.length === 0 && (
					<p className="py-6 text-center text-sm text-zinc-500">No category matches.</p>
				)}
			</div>
		</div>
	);
}

function ProductPicker({ selectedId, onPick }) {
	const [query, setQuery] = useState("");
	const search = useDebouncedValue(query.trim());
	const [results, setResults] = useState(null);
	const [error, setError] = useState("");

	useEffect(() => {
		let cancelled = false;
		listProducts({ q: search, limit: 8 })
			.then((d) => {
				if (!cancelled) setResults(d.products);
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, [search]);

	return (
		<div className="space-y-3">
			<Input
				type="search"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				placeholder="Search products by name..."
				aria-label="Search products"
			/>
			<Alert tone="error">{error}</Alert>
			<div role="radiogroup" aria-label="Product" className="space-y-2">
				{results === null && !error && (
					<p className="py-6 text-center text-sm text-zinc-500">Loading...</p>
				)}
				{results?.map((p) => (
					<PickRow
						key={p.id}
						selected={selectedId === p.id}
						onClick={() => onPick(p)}
						thumb={<Thumb src={p.images[0]?.url} fallback={p.name.charAt(0)} />}
						title={p.name}
						subtitle={`${formatRs(p.price)}${p.isActive ? "" : " · Inactive"}`}
					/>
				))}
				{results?.length === 0 && (
					<p className="py-6 text-center text-sm text-zinc-500">No product matches.</p>
				)}
			</div>
		</div>
	);
}

// Side panel to add or edit one menu item.
// appearance = { banners, pages, menus }; index = null for a new item.
export function MenuItemEditor({ where, index, appearance, categoryTree, storeSlug, onSave, onClose }) {
	const existing = index === null ? null : appearance.menus[where][index];
	const pages = appearance.pages;
	const existingPage =
		existing?.targetType === "page" ? pages.find((p) => p.slug === existing.targetRef) : null;

	const [label, setLabel] = useState(existing?.label ?? "");
	const [labelEdited, setLabelEdited] = useState(Boolean(existing));
	const [type, setType] = useState(existing?.targetType ?? "page");
	const [pageMode, setPageMode] = useState(existingPage ? "existing" : null);
	const [pageSlug, setPageSlug] = useState(existingPage?.slug ?? "");
	const [pageForm, setPageForm] = useState(() => pageFormValue(existingPage));
	const [categorySlug, setCategorySlug] = useState(
		existing?.targetType === "category" ? existing.targetRef : "",
	);
	const [product, setProduct] = useState(
		existing?.targetType === "product" ? { id: existing.targetRef } : null,
	);
	const [url, setUrl] = useState(existing?.targetType === "custom" ? existing.url : "");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	// Existing product item: load its name for the picker summary.
	useEffect(() => {
		if (!product?.id || product.name) return;
		let cancelled = false;
		getProduct(product.id)
			.then((d) => {
				if (!cancelled) setProduct(d.product);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [product]);

	function autoLabel(text) {
		if (!labelEdited) setLabel(text.slice(0, 40));
	}

	function pickExistingPage(p) {
		setPageMode("existing");
		setPageSlug(p.slug);
		setPageForm(pageFormValue(p));
		autoLabel(p.title);
	}

	function startNewPage() {
		setPageMode("new");
		setPageSlug("");
		setPageForm(pageFormValue(null));
	}

	// Builds the next { pages, menus } or throws a message for the seller.
	function buildNext() {
		const cleanLabel = label.trim() || (type === "page" ? pageForm.title.trim() : "");
		if (!cleanLabel) throw new Error("Give this menu item a label");

		let nextPages = pages;
		let menus = appearance.menus;
		let item;

		if (type === "page") {
			if (!pageMode) throw new Error("Choose a page or create a new one");
			const original = pageMode === "existing" ? pages.find((p) => p.slug === pageSlug) : null;
			const form =
				pageMode === "new" && !pageForm.slugEdited
					? { ...pageForm, slug: uniquePageSlug(pageForm.slug, pages) }
					: pageForm;
			const problem = pageError(form, pages, original?.slug ?? null);
			if (problem) throw new Error(problem);
			const page = toPage(form, original);
			if (original) {
				nextPages = pages.map((p) => (p.slug === original.slug ? page : p));
				if (original.slug !== page.slug) menus = relinkMenus(menus, original.slug, page.slug);
			} else {
				nextPages = [...pages, page];
			}
			item = { label: cleanLabel, targetType: "page", targetRef: page.slug, url: "" };
		} else if (type === "category") {
			if (!categorySlug) throw new Error("Choose a category");
			item = { label: cleanLabel, targetType: "category", targetRef: categorySlug, url: "" };
		} else if (type === "product") {
			if (!product?.id) throw new Error("Choose a product");
			item = { label: cleanLabel, targetType: "product", targetRef: product.id, url: "" };
		} else if (type === "custom") {
			const link = url.trim();
			if (!link || !isSafeLink(link)) {
				throw new Error("Link must start with / (like /sale) or be a full https:// address");
			}
			item = { label: cleanLabel, targetType: "custom", targetRef: "", url: link };
		} else {
			item = { label: cleanLabel, targetType: "none", targetRef: "", url: "" };
		}

		const list = [...menus[where]];
		if (index === null) list.push(item);
		else list[index] = item;
		return { pages: nextPages, menus: { ...menus, [where]: list } };
	}

	async function handleSave() {
		setError("");
		let next;
		try {
			next = buildNext();
		} catch (err) {
			setError(err.message);
			return;
		}
		setBusy(true);
		const problem = await onSave({ banners: appearance.banners, ...next });
		setBusy(false);
		if (problem) setError(problem);
	}

	return (
		<Drawer
			wide={type === "page" && Boolean(pageMode)}
			title={existing ? "Edit menu item" : `Add to ${where} menu`}
			description="Choose what customers see when they click this link."
			onClose={onClose}
			footer={
				<>
					<Button variant="secondary" onClick={onClose} disabled={busy}>
						Cancel
					</Button>
					<Button onClick={handleSave} loading={busy}>
						{busy ? "Saving..." : type === "page" && pageMode === "new" ? "Create page & add link" : "Save menu item"}
					</Button>
				</>
			}
		>
			<div className="space-y-6">
				<Field label="Links to">
					<SegmentedControl
						label="Links to"
						options={LINK_TYPES}
						value={type}
						onChange={(v) => {
							setType(v);
							setError("");
						}}
					/>
				</Field>

				{type === "page" && (
					<PagePicker
						pages={pages}
						mode={pageMode}
						selectedSlug={pageSlug}
						onPickExisting={pickExistingPage}
						onNew={startNewPage}
						form={pageForm}
						onFormChange={(patch) => {
							setPageForm((prev) => ({ ...prev, ...patch }));
							if (patch.title !== undefined) autoLabel(patch.title);
						}}
						storeSlug={storeSlug}
					/>
				)}
				{type === "category" && (
					<CategoryPicker
						tree={categoryTree}
						selected={categorySlug}
						onPick={(c) => {
							setCategorySlug(c.slug);
							autoLabel(c.name);
						}}
					/>
				)}
				{type === "product" && (
					<div className="space-y-3">
						{product?.name && (
							<p className="text-sm text-zinc-600">
								Selected: <span className="font-medium text-zinc-900">{product.name}</span>
							</p>
						)}
						<ProductPicker
							selectedId={product?.id}
							onPick={(p) => {
								setProduct(p);
								autoLabel(p.name);
							}}
						/>
					</div>
				)}
				{type === "custom" && (
					<Field
						label="Link address"
						htmlFor="menu-url"
						hint="A page on your store like /sale, or a full address like https://instagram.com/yourstore"
					>
						<Input
							id="menu-url"
							value={url}
							maxLength={200}
							onChange={(e) => setUrl(e.target.value)}
							placeholder="https://"
						/>
					</Field>
				)}
				{type === "none" && (
					<Alert tone="info">
						Shows the label as plain text, with no link. Useful as a heading in the footer.
					</Alert>
				)}

				<Field
					label="Menu label"
					htmlFor="menu-label"
					hint="The text customers see in the menu. Filled in for you; change it if you like."
				>
					<Input
						id="menu-label"
						value={label}
						maxLength={40}
						onChange={(e) => {
							setLabel(e.target.value);
							setLabelEdited(true);
						}}
						placeholder="e.g. Shop, FAQs, Skincare"
					/>
				</Field>

				<Alert tone="error">{error}</Alert>
			</div>
		</Drawer>
	);
}
