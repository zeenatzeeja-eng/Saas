"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { sf } from "../sfClasses";

const SORTS = [
	{ value: "newest", label: "Newest" },
	{ value: "price_asc", label: "Price: low to high" },
	{ value: "price_desc", label: "Price: high to low" },
	{ value: "name", label: "Name A–Z" },
];

const FORM_ID = "product-filters";
const field =
	"h-10 w-full rounded-[var(--sf-btn-radius)] border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 text-sm outline-none focus:border-[var(--sf-primary)]";
const pill =
	"cursor-pointer select-none rounded-full border border-[var(--sf-border)] px-3 py-1.5 text-sm transition has-checked:border-[var(--sf-primary)] has-checked:bg-[var(--sf-primary)] has-checked:text-[var(--sf-on-primary)] has-focus-visible:ring-2 has-focus-visible:ring-[var(--sf-primary)]";

const rupees = (paisa) => (paisa == null ? "" : String(Math.round(paisa / 100)));

// One filter group that can fold away. Open by default.
function Group({ title, children }) {
	return (
		<details open className={`group border-b ${sf.border} py-5`}>
			<summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold">
				{title}
				<span aria-hidden className={`${sf.muted} transition group-open:rotate-180`}>⌄</span>
			</summary>
			<div className="mt-4">{children}</div>
		</details>
	);
}

// Filter sidebar (desktop) / full-screen sheet (mobile), the sort menu and
// the active-filter chips. Every change goes straight into the URL, so the
// server renders the new results and the link can be shared.
export function FilterPanel({ basePath, query, facets, applied, total, lockCategory, children }) {
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const [open, setOpen] = useState(false);
	const formRef = useRef(null);

	useEffect(() => {
		if (!open) return;
		const onKey = (e) => e.key === "Escape" && setOpen(false);
		document.addEventListener("keydown", onKey);
		document.body.style.overflow = "hidden";
		return () => {
			document.removeEventListener("keydown", onKey);
			document.body.style.overflow = "";
		};
	}, [open]);

	const hrefOf = (params) => {
		const qs = params.toString();
		return qs ? `${basePath}?${qs}` : basePath;
	};
	const go = (params) => startTransition(() => router.push(hrefOf(params), { scroll: false }));

	// Reads the whole form (page is dropped: new filters start at page 1).
	const fromForm = () => {
		const params = new URLSearchParams();
		for (const [key, value] of new FormData(formRef.current)) {
			const v = String(value).trim();
			if (!v || (key === "sort" && v === "newest")) continue;
			params.append(key, v);
		}
		return params;
	};

	// Ticks apply at once; typed prices wait for Enter or the Go button.
	const onChange = (e) => {
		if (e.target.type === "number") return;
		go(fromForm());
	};
	const onSubmit = (e) => {
		e.preventDefault();
		go(fromForm());
	};

	// Links that remove one filter.
	const without = (key, value) => {
		const p = new URLSearchParams(query);
		const keep = value === undefined ? [] : p.getAll(key).filter((v) => v.toLowerCase() !== value);
		p.delete(key);
		keep.forEach((v) => p.append(key, v));
		p.delete("page");
		return hrefOf(p);
	};
	const clearAll = () => {
		const p = new URLSearchParams();
		if (applied.q) p.set("q", applied.q);
		const sort = new URLSearchParams(query).get("sort");
		if (sort) p.set("sort", sort);
		return hrefOf(p);
	};

	const chips = [];
	if (!lockCategory && applied.category) {
		const c = facets.categories.find((x) => x.slug === applied.category);
		chips.push({ label: c?.name ?? applied.category, href: without("category") });
	}
	if (applied.min != null || applied.max != null) {
		const label =
			applied.min != null && applied.max != null
				? `Rs ${rupees(applied.min)} – ${rupees(applied.max)}`
				: applied.min != null
					? `From Rs ${rupees(applied.min)}`
					: `Up to Rs ${rupees(applied.max)}`;
		const p = new URLSearchParams(query);
		p.delete("min");
		p.delete("max");
		p.delete("page");
		chips.push({ label, href: hrefOf(p) });
	}
	if (applied.sale) chips.push({ label: "On sale", href: without("sale") });
	if (applied.inStock) chips.push({ label: "In stock", href: without("inStock") });
	for (const [group, values] of Object.entries(applied.options ?? {})) {
		const g = facets.options.find((x) => x.key === group);
		for (const value of values) {
			const v = g?.values.find((x) => x.key === value);
			chips.push({ label: `${g?.name ?? group}: ${v?.value ?? value}`, href: without(`o.${group}`, value) });
		}
	}
	const filterCount = chips.length;
	const currentSort = new URLSearchParams(query).get("sort") ?? "newest";
	const price = facets.price;

	return (
		<div>
			{/* Toolbar */}
			<div className={`flex flex-wrap items-center justify-between gap-3 border-b ${sf.border} pb-4`}>
				<p className={`text-sm ${sf.muted}`} aria-live="polite">
					{pending ? "Updating…" : `${total} product${total === 1 ? "" : "s"}`}
				</p>
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={() => setOpen(true)}
						className={`inline-flex h-10 items-center gap-2 rounded-[var(--sf-btn-radius)] border ${sf.border} px-4 text-sm font-medium lg:hidden`}
					>
						<svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
							<path d="M3 5h14M6 10h8M8.5 15h3" strokeLinecap="round" />
						</svg>
						Filters{filterCount > 0 && ` (${filterCount})`}
					</button>
					<label className="sr-only" htmlFor="sort-select">Sort by</label>
					<select
						id="sort-select"
						name="sort"
						form={FORM_ID}
						defaultValue={currentSort}
						key={currentSort}
						onChange={() => go(fromForm())}
						className={`${field} w-auto`}
					>
						{SORTS.map((s) => (
							<option key={s.value} value={s.value}>{s.label}</option>
						))}
					</select>
				</div>
			</div>

			{/* Active filters */}
			{filterCount > 0 && (
				<div className="mt-4 flex flex-wrap items-center gap-2">
					{chips.map((c) => (
						<Link
							key={c.href + c.label}
							href={c.href}
							scroll={false}
							className={`inline-flex items-center gap-1.5 rounded-full ${sf.surface} px-3 py-1.5 text-xs font-medium hover:opacity-80`}
						>
							{c.label}
							<span aria-hidden>✕</span>
							<span className="sr-only">(remove)</span>
						</Link>
					))}
					<Link href={clearAll()} scroll={false} className={`ml-1 text-xs font-medium ${sf.link}`}>
						Clear all
					</Link>
				</div>
			)}

			<div className="mt-6 lg:grid lg:grid-cols-[240px_1fr] lg:gap-10">
				{/* Filters: sidebar on desktop, full-screen sheet on mobile */}
				<aside
					aria-label="Filters"
					className={
						open
							? "fixed inset-0 z-50 flex flex-col bg-[var(--sf-bg)] text-[var(--sf-text)]"
							: "hidden lg:block"
					}
				>
					<div className={`flex items-center justify-between border-b ${sf.border} px-5 py-4 lg:hidden`}>
						<p className="text-base font-semibold">Filters</p>
						<button type="button" onClick={() => setOpen(false)} className="p-1 text-xl leading-none" aria-label="Close filters">
							✕
						</button>
					</div>

					<form
						id={FORM_ID}
						ref={formRef}
						key={query}
						onChange={onChange}
						onSubmit={onSubmit}
						className="flex-1 overflow-y-auto px-5 lg:overflow-visible lg:px-0"
					>
						{applied.q && <input type="hidden" name="q" value={applied.q} />}

						{!lockCategory && facets.categories.length > 0 && (
							<Group title="Category">
								<div className="space-y-2.5">
									{[{ slug: "", name: "All", count: null }, ...facets.categories.filter((c) => c.count > 0 || c.slug === applied.category)].map((c) => (
										<label key={c.slug || "all"} className="flex cursor-pointer items-center gap-3 text-sm">
											<input
												type="radio"
												name="category"
												value={c.slug}
												defaultChecked={(applied.category ?? "") === c.slug}
												className="h-4 w-4 accent-[var(--sf-primary)]"
											/>
											<span className="flex-1">{c.name}</span>
											{c.count != null && <span className={`text-xs ${sf.muted}`}>{c.count}</span>}
										</label>
									))}
								</div>
							</Group>
						)}

						{price && (
							<Group title="Price (Rs)">
								<div className="flex items-center gap-2">
									<input
										type="number"
										name="min"
										min="0"
										inputMode="numeric"
										aria-label="Minimum price in rupees"
										placeholder={rupees(price.min)}
										defaultValue={rupees(applied.min)}
										className={field}
									/>
									<span className={sf.muted}>–</span>
									<input
										type="number"
										name="max"
										min="0"
										inputMode="numeric"
										aria-label="Maximum price in rupees"
										placeholder={rupees(price.max)}
										defaultValue={rupees(applied.max)}
										className={field}
									/>
									<button type="submit" className={`h-10 shrink-0 rounded-[var(--sf-btn-radius)] border ${sf.border} px-3 text-sm font-medium`}>
										Go
									</button>
								</div>
							</Group>
						)}

						{facets.options.map((g) => (
							<Group key={g.key} title={g.name}>
								<div className="flex flex-wrap gap-2">
									{g.values.map((v) => (
										<label key={v.key} className={pill}>
											<input
												type="checkbox"
												name={`o.${g.key}`}
												value={v.key}
												defaultChecked={v.selected}
												className="sr-only"
											/>
											{v.value}
											<span className="ml-1 opacity-60">{v.count}</span>
										</label>
									))}
								</div>
							</Group>
						))}

						<Group title="Availability">
							<div className="space-y-2.5">
								<label className="flex cursor-pointer items-center gap-3 text-sm">
									<input type="checkbox" name="inStock" value="1" defaultChecked={applied.inStock} className="h-4 w-4 accent-[var(--sf-primary)]" />
									<span className="flex-1">In stock</span>
									<span className={`text-xs ${sf.muted}`}>{facets.inStock}</span>
								</label>
								{(facets.sale > 0 || applied.sale) && (
									<label className="flex cursor-pointer items-center gap-3 text-sm">
										<input type="checkbox" name="sale" value="1" defaultChecked={applied.sale} className="h-4 w-4 accent-[var(--sf-primary)]" />
										<span className="flex-1">On sale</span>
										<span className={`text-xs ${sf.muted}`}>{facets.sale}</span>
									</label>
								)}
							</div>
						</Group>
					</form>

					<div className={`flex gap-3 border-t ${sf.border} px-5 py-4 lg:hidden`}>
						{filterCount > 0 && (
							<Link href={clearAll()} scroll={false} className={`inline-flex flex-1 items-center justify-center rounded-[var(--sf-btn-radius)] border ${sf.border} text-sm font-medium`}>
								Clear all
							</Link>
						)}
						<button type="button" onClick={() => setOpen(false)} className={`${sf.button} flex-[2]`}>
							{pending ? "Updating…" : `Show ${total} product${total === 1 ? "" : "s"}`}
						</button>
					</div>
				</aside>

				<div className={`mt-6 transition-opacity lg:mt-0 ${pending ? "opacity-50" : ""}`}>{children}</div>
			</div>
		</div>
	);
}
