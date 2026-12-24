"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Button, Field, Input, Select, SegmentedControl, Switch, Textarea } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { MediaPicker } from "@/features/media/MediaPicker";
import { getProduct, listProducts } from "@/features/products/productsApi";
import { BADGE_ICONS } from "./sectionTypes";

// Settings forms for each section type. Every change is sent up at once;
// the editor saves the draft and refreshes the preview.

const smallButton = "rounded-md p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 disabled:opacity-30";

// Link box with suggestions (store pages, categories); any https link works too.
function LinkField({ label = "Button link", value, onChange, categories }) {
	const id = useId();
	return (
		<Field label={label} htmlFor={id} hint="A page of your store like /products?sale=1, or a full https:// link." optional>
			<Input id={id} list={`${id}-list`} value={value} onChange={(e) => onChange(e.target.value)} placeholder="/products" />
			<datalist id={`${id}-list`}>
				<option value="/products">All products</option>
				<option value="/products?sale=1">On sale</option>
				<option value="/blog">Blog</option>
				{categories.map((c) => (
					<option key={c.id} value={`/categories/${c.slug}`}>
						{c.name}
					</option>
				))}
			</datalist>
		</Field>
	);
}

function TextField({ label, value, onChange, max, optional, hint, placeholder }) {
	const id = useId();
	return (
		<Field label={label} htmlFor={id} optional={optional} hint={hint}>
			<Input id={id} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
		</Field>
	);
}

function ImageField({ value, onChange, hint = "Wide photos (about 4:3) look best." }) {
	const [picking, setPicking] = useState(false);
	return (
		<Field label="Image" hint={hint}>
			{value ? (
				<div className="flex items-center gap-3">
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img src={value} alt="" className="h-16 w-20 rounded-md border border-zinc-200 object-cover" />
					<div className="flex gap-2">
						<Button size="sm" variant="secondary" onClick={() => setPicking(true)}>
							Change
						</Button>
						<Button size="sm" variant="ghost" onClick={() => onChange("")}>
							Remove
						</Button>
					</div>
				</div>
			) : (
				<Button variant="secondary" onClick={() => setPicking(true)}>
					<Icon name="image" className="h-4 w-4" />
					Choose image
				</Button>
			)}
			{picking && (
				<MediaPicker
					onClose={() => setPicking(false)}
					onPick={(m) => {
						onChange(m.url);
						setPicking(false);
					}}
				/>
			)}
		</Field>
	);
}

function Columns({ value, onChange, min, max }) {
	const options = [];
	for (let n = min; n <= max; n++) options.push({ value: n, label: String(n) });
	return (
		<Field label="Per row on desktop" hint="Phones always show 2.">
			<SegmentedControl label="Per row on desktop" options={options} value={value} onChange={onChange} />
		</Field>
	);
}

// Tick categories; none ticked means "all main categories".
function CategoryPicker({ categories, value, onChange }) {
	const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id].slice(0, 12));
	return (
		<Field label="Categories" hint={value.length ? `${value.length} picked, shown in this order.` : "None picked: all main categories are shown."}>
			<div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-zinc-200 p-2">
				{categories.length === 0 && <p className="p-2 text-xs text-zinc-500">No categories yet.</p>}
				{categories.map((c) => (
					<label key={c.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-zinc-50">
						<input type="checkbox" checked={value.includes(c.id)} onChange={() => toggle(c.id)} className="h-4 w-4 accent-brand-600" />
						{c.name}
					</label>
				))}
			</div>
		</Field>
	);
}

// Search products and build an ordered list.
function ProductPicker({ value, onChange }) {
	const [names, setNames] = useState({}); // id -> name
	const [query, setQuery] = useState("");
	const [results, setResults] = useState([]);

	// Names for products picked earlier.
	useEffect(() => {
		let cancelled = false;
		const missing = value.filter((id) => !(id in names));
		if (!missing.length) return;
		Promise.all(missing.map((id) => getProduct(id).then((r) => [id, r.product.name]).catch(() => [id, "(deleted product)"]))).then((pairs) => {
			if (!cancelled) setNames((n) => ({ ...n, ...Object.fromEntries(pairs) }));
		});
		return () => {
			cancelled = true;
		};
	}, [value, names]);

	useEffect(() => {
		let cancelled = false;
		const q = query.trim();
		if (!q) return;
		const t = setTimeout(() => {
			listProducts({ q, limit: 8 })
				.then((r) => !cancelled && setResults(r.products))
				.catch(() => {});
		}, 300);
		return () => {
			cancelled = true;
			clearTimeout(t);
		};
	}, [query]);

	const move = (i, d) => {
		const next = [...value];
		[next[i], next[i + d]] = [next[i + d], next[i]];
		onChange(next);
	};

	return (
		<Field label="Products" hint={`${value.length} of 24 picked. Shown in this order.`}>
			<div className="space-y-2">
				{value.map((id, i) => (
					<div key={id} className="flex items-center gap-2 rounded-lg border border-zinc-200 px-2 py-1.5 text-sm">
						<span className="min-w-0 flex-1 truncate">{names[id] ?? "Loading…"}</span>
						<button type="button" className={smallButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
							<Icon name="up" className="h-4 w-4" />
						</button>
						<button type="button" className={smallButton} disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
							<Icon name="down" className="h-4 w-4" />
						</button>
						<button type="button" className={smallButton} onClick={() => onChange(value.filter((x) => x !== id))} aria-label="Remove">
							<Icon name="trash" className="h-4 w-4" />
						</button>
					</div>
				))}
				<Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products to add…" aria-label="Search products to add" />
				{query.trim() && (
					<div className="max-h-48 overflow-y-auto rounded-lg border border-zinc-200">
						{results.length === 0 && <p className="p-3 text-xs text-zinc-500">No products found.</p>}
						{results.map((p) => {
							const picked = value.includes(p.id);
							return (
								<button
									key={p.id}
									type="button"
									disabled={picked || value.length >= 24}
									onClick={() => {
										setNames((n) => ({ ...n, [p.id]: p.name }));
										onChange([...value, p.id]);
									}}
									className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-50 disabled:opacity-50"
								>
									<span className="truncate">{p.name}</span>
									<span className="text-xs text-brand-700">{picked ? "Added" : "Add"}</span>
								</button>
							);
						})}
					</div>
				)}
			</div>
		</Field>
	);
}

function HeroSettings({ s, set }) {
	return (
		<>
			<p className="rounded-lg bg-brand-50 p-3 text-xs text-brand-800">
				Banner images, text and links are managed in{" "}
				<Link href="/dashboard/storefront/banners" className="font-medium underline">
					Appearance → Banners
				</Link>
				. Here you choose how they are shown.
			</p>
			<Field label="Layout">
				<SegmentedControl label="Layout" value={s.layout} onChange={(v) => set({ layout: v })} options={[{ value: "slideshow", label: "Slideshow" }, { value: "stacked", label: "One under another" }]} />
			</Field>
			<Field label="Width">
				<SegmentedControl label="Width" value={s.width} onChange={(v) => set({ width: v })} options={[{ value: "contained", label: "Boxed" }, { value: "full", label: "Full width" }]} />
			</Field>
			<Field label="Height">
				<SegmentedControl label="Height" value={s.height} onChange={(v) => set({ height: v })} options={[{ value: "small", label: "Short" }, { value: "medium", label: "Medium" }, { value: "large", label: "Tall" }]} />
			</Field>
			{s.layout === "slideshow" && <Switch label="Play automatically" description="Moves to the next banner every 5 seconds." checked={s.autoplay} onChange={(v) => set({ autoplay: v })} />}
		</>
	);
}

function CategoryGridSettings({ s, set, categories }) {
	return (
		<>
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			<Field label="Style">
				<SegmentedControl label="Style" value={s.style} onChange={(v) => set({ style: v })} options={[{ value: "cards", label: "Cards" }, { value: "circles", label: "Circles" }, { value: "tiles", label: "Photo tiles" }]} />
			</Field>
			<Columns value={s.columns} min={2} max={6} onChange={(v) => set({ columns: v })} />
			<CategoryPicker categories={categories} value={s.categoryIds} onChange={(v) => set({ categoryIds: v })} />
			<Switch label="Show products under each category" description="A row of 4 newest products for every category." checked={s.showProducts} onChange={(v) => set({ showProducts: v })} />
		</>
	);
}

function CollectionSettings({ s, set, categories }) {
	const id = useId();
	return (
		<>
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			<Field label="Which products" htmlFor={id}>
				<Select id={id} value={s.source} onChange={(e) => set({ source: e.target.value })}>
					<option value="newest">Newest products</option>
					<option value="best_sellers">Best sellers (from your orders)</option>
					<option value="sale">Products on sale</option>
					<option value="category">From one category</option>
					<option value="manual">Hand-picked products</option>
				</Select>
			</Field>
			{s.source === "category" && (
				<Field label="Category" htmlFor={`${id}-cat`} error={s.categoryId ? "" : "Pick a category"}>
					<Select id={`${id}-cat`} value={s.categoryId ?? ""} onChange={(e) => set({ categoryId: e.target.value || null })}>
						<option value="">Choose…</option>
						{categories.map((c) => (
							<option key={c.id} value={c.id}>
								{c.name}
							</option>
						))}
					</Select>
				</Field>
			)}
			{s.source === "manual" && <ProductPicker value={s.productIds} onChange={(v) => set({ productIds: v })} />}
			<Field label="How many products" htmlFor={`${id}-n`}>
				<Select id={`${id}-n`} value={s.limit} onChange={(e) => set({ limit: Number(e.target.value) })}>
					{[2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
						<option key={n} value={n}>
							{n}
						</option>
					))}
				</Select>
			</Field>
			<Field label="Layout">
				<SegmentedControl label="Layout" value={s.layout} onChange={(v) => set({ layout: v })} options={[{ value: "grid", label: "Grid" }, { value: "slider", label: "Swipe row" }]} />
			</Field>
			<Columns value={s.columns} min={2} max={5} onChange={(v) => set({ columns: v })} />
			<Switch label={'Show "View all" link'} checked={s.showViewAll} onChange={(v) => set({ showViewAll: v })} />
		</>
	);
}

function BadgeSettings({ s, set }) {
	const update = (i, patch) => set({ items: s.items.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
	return (
		<>
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			{s.items.map((b, i) => (
				<div key={i} className="space-y-3 rounded-lg border border-zinc-200 p-3">
					<div className="flex items-center justify-between">
						<p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Badge {i + 1}</p>
						<button type="button" className={smallButton} disabled={s.items.length <= 1} onClick={() => set({ items: s.items.filter((_, j) => j !== i) })} aria-label={`Remove badge ${i + 1}`}>
							<Icon name="trash" className="h-4 w-4" />
						</button>
					</div>
					<Select aria-label="Icon" value={b.icon} onChange={(e) => update(i, { icon: e.target.value })}>
						{BADGE_ICONS.map((o) => (
							<option key={o.value} value={o.value}>
								Icon: {o.label}
							</option>
						))}
					</Select>
					<Input aria-label="Badge title" value={b.title} maxLength={40} placeholder="Title" onChange={(e) => update(i, { title: e.target.value })} />
					<Input aria-label="Badge text" value={b.text} maxLength={80} placeholder="Short line (optional)" onChange={(e) => update(i, { text: e.target.value })} />
				</div>
			))}
			{s.items.length < 4 && (
				<Button variant="secondary" onClick={() => set({ items: [...s.items, { icon: "original", title: "New badge", text: "" }] })}>
					<Icon name="plus" className="h-4 w-4" />
					Add badge
				</Button>
			)}
		</>
	);
}

function TextSettings({ s, set, categories, withImage }) {
	const id = useId();
	return (
		<>
			{withImage && <ImageField value={s.image} onChange={(v) => set({ image: v })} />}
			{withImage && s.image && (
				<Field label="Image side">
					<SegmentedControl label="Image side" value={s.imagePosition} onChange={(v) => set({ imagePosition: v })} options={[{ value: "left", label: "Left" }, { value: "right", label: "Right" }]} />
				</Field>
			)}
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			<Field label="Text" htmlFor={id} hint="Leave an empty line to start a new paragraph." optional>
				<Textarea id={id} rows={5} value={s.text} maxLength={withImage ? 600 : 1000} onChange={(e) => set({ text: e.target.value })} />
			</Field>
			{!withImage && (
				<Field label="Alignment">
					<SegmentedControl label="Alignment" value={s.align} onChange={(v) => set({ align: v })} options={[{ value: "left", label: "Left" }, { value: "center", label: "Center" }]} />
				</Field>
			)}
			<TextField label="Button text" value={s.buttonLabel} max={30} optional placeholder="Shop now" onChange={(v) => set({ buttonLabel: v })} />
			<LinkField value={s.link} onChange={(v) => set({ link: v })} categories={categories} />
		</>
	);
}

// A list of repeated cards (tabs, reviews, questions...) with move and remove.
function ItemList({ items, onChange, max, itemName, newItem, children, min = 0 }) {
	const move = (i, d) => {
		const next = [...items];
		[next[i], next[i + d]] = [next[i + d], next[i]];
		onChange(next);
	};
	const update = (i, patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
	return (
		<>
			{items.map((item, i) => (
				<div key={i} className="space-y-3 rounded-lg border border-zinc-200 p-3">
					<div className="flex items-center justify-between">
						<p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
							{itemName} {i + 1}
						</p>
						<div className="flex">
							<button type="button" className={smallButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${itemName} ${i + 1} up`}>
								<Icon name="up" className="h-4 w-4" />
							</button>
							<button type="button" className={smallButton} disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${itemName} ${i + 1} down`}>
								<Icon name="down" className="h-4 w-4" />
							</button>
							<button type="button" className={smallButton} disabled={items.length <= min} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${itemName} ${i + 1}`}>
								<Icon name="trash" className="h-4 w-4" />
							</button>
						</div>
					</div>
					{children(item, (patch) => update(i, patch), i)}
				</div>
			))}
			{items.length < max && (
				<Button variant="secondary" onClick={() => onChange([...items, newItem()])}>
					<Icon name="plus" className="h-4 w-4" />
					Add {itemName.toLowerCase()}
				</Button>
			)}
		</>
	);
}

const SOURCE_OPTIONS = [
	{ value: "newest", label: "Newest products" },
	{ value: "best_sellers", label: "Best sellers" },
	{ value: "sale", label: "On sale" },
	{ value: "category", label: "One category" },
];

function ProductTabsSettings({ s, set, categories }) {
	const id = useId();
	return (
		<>
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			<ItemList items={s.tabs} onChange={(tabs) => set({ tabs })} max={4} min={1} itemName="Tab" newItem={() => ({ label: "New tab", source: "newest", categoryId: null })}>
				{(t, update) => (
					<>
						<Input aria-label="Tab name" value={t.label} maxLength={30} placeholder="Tab name" onChange={(e) => update({ label: e.target.value })} />
						<Select aria-label="Products in this tab" value={t.source} onChange={(e) => update({ source: e.target.value })}>
							{SOURCE_OPTIONS.map((o) => (
								<option key={o.value} value={o.value}>
									{o.label}
								</option>
							))}
						</Select>
						{t.source === "category" && (
							<Select aria-label="Category" value={t.categoryId ?? ""} onChange={(e) => update({ categoryId: e.target.value || null })}>
								<option value="">Choose a category…</option>
								{categories.map((c) => (
									<option key={c.id} value={c.id}>
										{c.name}
									</option>
								))}
							</Select>
						)}
					</>
				)}
			</ItemList>
			<p className="text-xs text-zinc-500">A tab with no products (e.g. nothing on sale) is hidden automatically.</p>
			<Field label="Products per tab" htmlFor={`${id}-n`}>
				<Select id={`${id}-n`} value={s.limit} onChange={(e) => set({ limit: Number(e.target.value) })}>
					{[4, 6, 8, 10, 12].map((n) => (
						<option key={n} value={n}>
							{n}
						</option>
					))}
				</Select>
			</Field>
			<Columns value={s.columns} min={2} max={5} onChange={(v) => set({ columns: v })} />
		</>
	);
}

function PromoSettings({ s, set, categories }) {
	return (
		<>
			<ItemList items={s.items} onChange={(items) => set({ items })} max={3} itemName="Banner" newItem={() => ({ image: "", title: "", text: "", buttonLabel: "Shop now", link: "/products" })}>
				{(b, update) => (
					<>
						<ImageField value={b.image} onChange={(v) => update({ image: v })} hint="Text sits on the photo, so a calm photo works best." />
						<Input aria-label="Banner heading" value={b.title} maxLength={60} placeholder="Heading, e.g. Lipsticks 20% off" onChange={(e) => update({ title: e.target.value })} />
						<Input aria-label="Banner text" value={b.text} maxLength={120} placeholder="Short line (optional)" onChange={(e) => update({ text: e.target.value })} />
						<Input aria-label="Button text" value={b.buttonLabel} maxLength={30} placeholder="Button text (optional)" onChange={(e) => update({ buttonLabel: e.target.value })} />
						<LinkField label="Link" value={b.link} onChange={(v) => update({ link: v })} categories={categories} />
					</>
				)}
			</ItemList>
			<p className="text-xs text-zinc-500">Banners without an image are hidden. The whole card is clickable.</p>
			<Field label="Height">
				<SegmentedControl label="Height" value={s.height} onChange={(v) => set({ height: v })} options={[{ value: "small", label: "Short" }, { value: "medium", label: "Medium" }, { value: "large", label: "Tall" }]} />
			</Field>
		</>
	);
}

// <input type="datetime-local"> works in the seller's own time; we store UTC.
const toLocalInput = (iso) => {
	if (!iso) return "";
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	const pad = (n) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function CountdownSettings({ s, set, categories }) {
	const id = useId();
	const ended = s.endsAt && new Date(s.endsAt) <= new Date();
	return (
		<>
			<Field label="Sale ends at" htmlFor={id} hint="Your local time. The block hides itself when the time is up." error={ended ? "This time has passed, so the block is hidden." : ""}>
				<Input id={id} type="datetime-local" value={toLocalInput(s.endsAt)} onChange={(e) => set({ endsAt: e.target.value ? new Date(e.target.value).toISOString() : "" })} />
			</Field>
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			<TextField label="Text" value={s.text} max={200} optional placeholder="Up to 40% off on all serums" onChange={(v) => set({ text: v })} />
			<TextField label="Button text" value={s.buttonLabel} max={30} optional onChange={(v) => set({ buttonLabel: v })} />
			<LinkField value={s.link} onChange={(v) => set({ link: v })} categories={categories} />
		</>
	);
}

// Search and pick one product.
function SingleProductPicker({ value, onChange }) {
	const [name, setName] = useState("");
	const [query, setQuery] = useState("");
	const [results, setResults] = useState([]);

	useEffect(() => {
		let cancelled = false;
		if (!value) return;
		getProduct(value)
			.then((r) => !cancelled && setName(r.product.name))
			.catch(() => !cancelled && setName("(deleted product)"));
		return () => {
			cancelled = true;
		};
	}, [value]);

	useEffect(() => {
		let cancelled = false;
		const q = query.trim();
		if (!q) return;
		const t = setTimeout(() => {
			listProducts({ q, limit: 8 })
				.then((r) => !cancelled && setResults(r.products))
				.catch(() => {});
		}, 300);
		return () => {
			cancelled = true;
			clearTimeout(t);
		};
	}, [query]);

	return (
		<Field label="Product" error={value ? "" : "Pick a product"}>
			<div className="space-y-2">
				{value && (
					<div className="flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50/50 px-3 py-2 text-sm">
						<span className="min-w-0 flex-1 truncate font-medium">{name || "Loading…"}</span>
						<button type="button" className={smallButton} onClick={() => onChange(null)} aria-label="Remove product">
							<Icon name="trash" className="h-4 w-4" />
						</button>
					</div>
				)}
				<Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={value ? "Search to change the product…" : "Search products…"} aria-label="Search products" />
				{query.trim() && (
					<div className="max-h-48 overflow-y-auto rounded-lg border border-zinc-200">
						{results.length === 0 && <p className="p-3 text-xs text-zinc-500">No products found.</p>}
						{results.map((p) => (
							<button
								key={p.id}
								type="button"
								onClick={() => {
									setName(p.name);
									onChange(p.id);
									setQuery("");
								}}
								className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-zinc-50"
							>
								<span className="truncate">{p.name}</span>
								<span className="text-xs text-brand-700">{p.id === value ? "Chosen" : "Choose"}</span>
							</button>
						))}
					</div>
				)}
			</div>
		</Field>
	);
}

function FeaturedProductSettings({ s, set }) {
	const id = useId();
	return (
		<>
			<SingleProductPicker value={s.productId} onChange={(v) => set({ productId: v })} />
			<TextField label="Small heading" value={s.title} max={80} optional placeholder="Product of the month" onChange={(v) => set({ title: v })} />
			<Field label="Text" htmlFor={id} optional hint="Why customers love it. Leave an empty line for a new paragraph.">
				<Textarea id={id} rows={4} value={s.text} maxLength={400} onChange={(e) => set({ text: e.target.value })} />
			</Field>
			<TextField label="Button text" value={s.buttonLabel} max={30} onChange={(v) => set({ buttonLabel: v })} />
			<Field label="Photo side">
				<SegmentedControl label="Photo side" value={s.imagePosition} onChange={(v) => set({ imagePosition: v })} options={[{ value: "left", label: "Left" }, { value: "right", label: "Right" }]} />
			</Field>
		</>
	);
}

function TestimonialSettings({ s, set }) {
	return (
		<>
			<p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
				Use real reviews from your customers (WhatsApp, Instagram comments, messages). Made-up reviews break trust.
			</p>
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			<ItemList items={s.items} onChange={(items) => set({ items })} max={9} itemName="Review" newItem={() => ({ name: "", text: "", rating: 5, location: "" })}>
				{(r, update) => (
					<>
						<div className="grid grid-cols-2 gap-2">
							<Input aria-label="Customer name" value={r.name} maxLength={60} placeholder="Customer name" onChange={(e) => update({ name: e.target.value })} />
							<Input aria-label="City" value={r.location} maxLength={40} placeholder="City (optional)" onChange={(e) => update({ location: e.target.value })} />
						</div>
						<Select aria-label="Stars" value={r.rating} onChange={(e) => update({ rating: Number(e.target.value) })}>
							{[5, 4, 3, 2, 1].map((n) => (
								<option key={n} value={n}>
									{"★".repeat(n)} {n} star{n > 1 ? "s" : ""}
								</option>
							))}
						</Select>
						<Textarea aria-label="What they said" rows={3} value={r.text} maxLength={400} placeholder="What they said" onChange={(e) => update({ text: e.target.value })} />
					</>
				)}
			</ItemList>
		</>
	);
}

function FaqSettings({ s, set }) {
	return (
		<>
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			<ItemList items={s.items} onChange={(items) => set({ items })} max={15} itemName="Question" newItem={() => ({ question: "", answer: "" })}>
				{(q, update) => (
					<>
						<Input aria-label="Question" value={q.question} maxLength={160} placeholder="Do you offer Cash on Delivery?" onChange={(e) => update({ question: e.target.value })} />
						<Textarea aria-label="Answer" rows={3} value={q.answer} maxLength={1000} placeholder="Answer" onChange={(e) => update({ answer: e.target.value })} />
					</>
				)}
			</ItemList>
			{s.items.length === 0 && <p className="text-xs text-zinc-500">Ideas: delivery time, Cash on Delivery, returns, original products, skin type advice.</p>}
		</>
	);
}

// Same rule as the backend (validators/home.js videoEmbed), for an early hint.
const looksLikeVideo = (url) => /^https?:\/\/(www\.|m\.)?(youtube\.com\/(watch\?|shorts\/|embed\/|live\/)|youtu\.be\/|(player\.)?vimeo\.com\/)/i.test(url.trim());

function VideoSettings({ s, set }) {
	const id = useId();
	const bad = s.url.trim() && !looksLikeVideo(s.url);
	return (
		<>
			<Field label="Video link" htmlFor={id} hint="Copy the link from YouTube (Share → Copy) or Vimeo." error={bad ? "Paste a YouTube or Vimeo link" : ""}>
				<Input id={id} value={s.url} maxLength={300} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => set({ url: e.target.value })} />
			</Field>
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			<TextField label="Text under the video" value={s.text} max={300} optional onChange={(v) => set({ text: v })} />
		</>
	);
}

function BlogPostsSettings({ s, set }) {
	return (
		<>
			<p className="rounded-lg bg-brand-50 p-3 text-xs text-brand-800">
				Shows your newest published posts from{" "}
				<Link href="/dashboard/storefront/blog" className="font-medium underline">
					Blog
				</Link>
				. Hidden while you have none.
			</p>
			<TextField label="Heading" value={s.title} max={80} optional onChange={(v) => set({ title: v })} />
			<Field label="How many posts">
				<SegmentedControl label="How many posts" value={s.limit} onChange={(v) => set({ limit: v })} options={[2, 3, 4, 6].map((n) => ({ value: n, label: String(n) }))} />
			</Field>
		</>
	);
}

export function SectionSettings({ section, onChange, categories }) {
	const s = section.settings;
	const set = (patch) => onChange({ ...section, settings: { ...s, ...patch } });
	switch (section.type) {
		case "hero":
			return <HeroSettings s={s} set={set} />;
		case "category_grid":
			return <CategoryGridSettings s={s} set={set} categories={categories} />;
		case "product_collection":
			return <CollectionSettings s={s} set={set} categories={categories} />;
		case "trust_badges":
			return <BadgeSettings s={s} set={set} />;
		case "image_text":
			return <TextSettings s={s} set={set} categories={categories} withImage />;
		case "rich_text":
			return <TextSettings s={s} set={set} categories={categories} />;
		case "product_tabs":
			return <ProductTabsSettings s={s} set={set} categories={categories} />;
		case "promo_banners":
			return <PromoSettings s={s} set={set} categories={categories} />;
		case "countdown":
			return <CountdownSettings s={s} set={set} categories={categories} />;
		case "featured_product":
			return <FeaturedProductSettings s={s} set={set} />;
		case "testimonials":
			return <TestimonialSettings s={s} set={set} />;
		case "faq":
			return <FaqSettings s={s} set={set} />;
		case "video":
			return <VideoSettings s={s} set={set} />;
		case "blog_posts":
			return <BlogPostsSettings s={s} set={set} />;
		default:
			return null;
	}
}

// Announcement bar: up to 3 short messages that take turns.
export function AnnouncementSettings({ value, onChange, categories }) {
	const messages = value.messages;
	const update = (i, patch) => onChange({ ...value, messages: messages.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
	return (
		<>
			<Switch
				label="Show announcement bar"
				description="A thin strip above the header on every page."
				checked={value.enabled}
				onChange={(v) => onChange({ ...value, enabled: v, messages: v && !messages.length ? [{ text: "Free delivery on orders over Rs 3,000", link: "" }] : messages })}
			/>
			{messages.map((m, i) => (
				<div key={i} className="space-y-3 rounded-lg border border-zinc-200 p-3">
					<div className="flex items-center justify-between">
						<p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Message {i + 1}</p>
						<button type="button" className={smallButton} onClick={() => onChange({ ...value, messages: messages.filter((_, j) => j !== i) })} aria-label={`Remove message ${i + 1}`}>
							<Icon name="trash" className="h-4 w-4" />
						</button>
					</div>
					<Input aria-label={`Message ${i + 1} text`} value={m.text} maxLength={120} onChange={(e) => update(i, { text: e.target.value })} placeholder="Eid sale: 20% off everything" />
					<LinkField label="Link" value={m.link} onChange={(v) => update(i, { link: v })} categories={categories} />
				</div>
			))}
			{messages.length < 3 && (
				<Button variant="secondary" onClick={() => onChange({ ...value, messages: [...messages, { text: "", link: "" }] })}>
					<Icon name="plus" className="h-4 w-4" />
					Add message
				</Button>
			)}
			{messages.length > 1 && <p className="text-xs text-zinc-500">Messages take turns every 4 seconds.</p>}
		</>
	);
}
