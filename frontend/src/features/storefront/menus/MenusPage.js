"use client";

import { useEffect, useState } from "react";
import {
	Alert,
	Badge,
	Button,
	Card,
	CardHeader,
	EmptyState,
	LoadingBlock,
	PageHeader,
	cx,
} from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { useStore } from "@/features/store/useStore";
import { listCategories } from "@/features/categories/categoriesApi";
import { getAppearance, saveAppearance } from "../storefrontApi";
import { EMPTY_APPEARANCE } from "../appearanceUtils";
import { LINK_TYPES, MenuItemEditor } from "./MenuItemEditor";

const MENUS = [
	{ key: "header", label: "Header menu", hint: "Shown at the top of every page" },
	{ key: "footer", label: "Footer menu", hint: "Shown at the bottom of every page" },
];

const TYPE_ICON = Object.fromEntries(LINK_TYPES.map((t) => [t.value, t.icon]));

// Text + warning for where one menu item points.
function describe(item, pages, categories) {
	switch (item.targetType) {
		case "page": {
			const page = pages.find((p) => p.slug === item.targetRef);
			if (!page) return { text: "Page was deleted", warn: true };
			return { text: `Page · ${page.title}`, warn: !page.published, note: page.published ? null : "Draft" };
		}
		case "category": {
			const cat = categories.find((c) => c.slug === item.targetRef);
			if (!cat) return { text: "Category was deleted", warn: true };
			return { text: `Category · ${cat.name}`, warn: !cat.isActive, note: cat.isActive ? null : "Hidden" };
		}
		case "product":
			return { text: "Product page" };
		case "custom":
			return { text: item.url };
		default:
			return { text: "Text only, no link" };
	}
}

export function MenusPage() {
	const { store } = useStore();
	const [current, setCurrent] = useState(EMPTY_APPEARANCE);
	const [categoryTree, setCategoryTree] = useState([]);
	const [loaded, setLoaded] = useState(false);
	const [active, setActive] = useState("header");
	const [editor, setEditor] = useState(null); // { index } or null
	const [notice, setNotice] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let cancelled = false;
		Promise.all([getAppearance(), listCategories()])
			.then(([appearance, cats]) => {
				if (cancelled) return;
				setCurrent(appearance);
				setCategoryTree(cats.categories);
				setLoaded(true);
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	const categories = categoryTree.flatMap((p) => [p, ...p.children]);
	const items = current.menus[active];
	const menuMeta = MENUS.find((m) => m.key === active);

	// Saves the whole appearance. Returns an error message, or "" on success.
	async function save(next, message) {
		setBusy(true);
		setError("");
		setNotice("");
		try {
			const saved = await saveAppearance(next);
			setCurrent(saved);
			setNotice(message);
			return "";
		} catch (err) {
			return err.message;
		} finally {
			setBusy(false);
		}
	}

	async function saveList(list, message) {
		const problem = await save({ ...current, menus: { ...current.menus, [active]: list } }, message);
		if (problem) setError(problem);
	}

	function move(index, dir) {
		const list = [...items];
		const target = index + dir;
		if (target < 0 || target >= list.length) return;
		[list[index], list[target]] = [list[target], list[index]];
		saveList(list, "Menu order saved");
	}

	function remove(index) {
		const item = items[index];
		if (!window.confirm(`Remove "${item.label}" from the ${active} menu?`)) return;
		saveList(
			items.filter((_, i) => i !== index),
			`"${item.label}" removed`,
		);
	}

	return (
		<div>
			<PageHeader
				title="Navigation menu"
				description="Choose the links customers see in your store header and footer. Link to pages, categories, products or any address."
				actions={
					store && (
						<Button variant="secondary" href={`/${store.slug}`} target="_blank" rel="noreferrer">
							<Icon name="eye" className="h-4 w-4" />
							View store
						</Button>
					)
				}
			/>

			<div className="space-y-4">
				<Alert tone="success" onDismiss={() => setNotice("")}>
					{notice}
				</Alert>
				<Alert tone="error">{error}</Alert>

				{!loaded && !error && <LoadingBlock />}

				{loaded && (
					<>
						<div role="tablist" aria-label="Menus" className="inline-flex rounded-lg bg-zinc-100 p-1">
							{MENUS.map((m) => (
								<button
									key={m.key}
									type="button"
									role="tab"
									aria-selected={active === m.key}
									onClick={() => setActive(m.key)}
									className={cx(
										"rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
										active === m.key
											? "bg-white text-zinc-900 shadow-sm"
											: "text-zinc-500 hover:text-zinc-800",
									)}
								>
									{m.label}
									<span className="ml-2 text-xs text-zinc-400">{current.menus[m.key].length}</span>
								</button>
							))}
						</div>

						<Card>
							<CardHeader
								title={menuMeta.label}
								description={menuMeta.hint}
								actions={
									<Button size="sm" onClick={() => setEditor({ index: null })} disabled={busy}>
										<Icon name="plus" className="h-4 w-4" />
										Add menu item
									</Button>
								}
							/>

							{items.length === 0 ? (
								<EmptyState
									icon={<Icon name="navigation" />}
									title={`Your ${active} menu is empty`}
									description="Add links to your categories, policy pages or a sale. A good start: Shop, About us, FAQs, Contact."
									action={
										<Button onClick={() => setEditor({ index: null })}>
											<Icon name="plus" className="h-4 w-4" />
											Add your first link
										</Button>
									}
								/>
							) : (
								<ul className="divide-y divide-zinc-100">
									{items.map((item, i) => {
										const d = describe(item, current.pages, categories);
										return (
											<li key={`${item.label}-${i}`} className="flex items-center gap-3 px-5 py-3">
												<div className="flex flex-col">
													<button
														type="button"
														onClick={() => move(i, -1)}
														disabled={busy || i === 0}
														aria-label={`Move ${item.label} up`}
														className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-30"
													>
														<Icon name="up" className="h-4 w-4" />
													</button>
													<button
														type="button"
														onClick={() => move(i, 1)}
														disabled={busy || i === items.length - 1}
														aria-label={`Move ${item.label} down`}
														className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-30"
													>
														<Icon name="down" className="h-4 w-4" />
													</button>
												</div>
												<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500">
													{TYPE_ICON[item.targetType]}
												</div>
												<div className="min-w-0 flex-1">
													<p className="truncate text-sm font-medium text-zinc-900">{item.label}</p>
													<p className={cx("truncate text-xs", d.warn ? "text-amber-700" : "text-zinc-500")}>
														{d.text}
													</p>
												</div>
												{d.note && <Badge tone="warning">{d.note}</Badge>}
												<Button size="sm" variant="secondary" onClick={() => setEditor({ index: i })} disabled={busy}>
													<Icon name="pencil" className="h-3.5 w-3.5" />
													Edit
												</Button>
												<Button
													size="sm"
													variant="danger-outline"
													onClick={() => remove(i)}
													disabled={busy}
													aria-label={`Remove ${item.label}`}
												>
													<Icon name="trash" className="h-3.5 w-3.5" />
												</Button>
											</li>
										);
									})}
								</ul>
							)}
						</Card>

						{items.length > 0 && (
							<Card className="p-5">
								<p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
									Preview
								</p>
								<div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-dashed border-zinc-200 px-4 py-3 text-sm">
									<span className="mr-4 font-semibold text-zinc-900">{store?.name}</span>
									{items.map((item, i) => (
										<span
											key={`${item.label}-p-${i}`}
											className={item.targetType === "none" ? "text-zinc-400" : "text-zinc-700 underline-offset-4 hover:underline"}
										>
											{item.label}
										</span>
									))}
								</div>
							</Card>
						)}
					</>
				)}
			</div>

			{editor && (
				<MenuItemEditor
					where={active}
					index={editor.index}
					appearance={current}
					categoryTree={categoryTree}
					storeSlug={store?.slug}
					onClose={() => setEditor(null)}
					onSave={async (next) => {
						const problem = await save(next, editor.index === null ? "Menu item added" : "Menu item updated");
						if (!problem) setEditor(null);
						return problem;
					}}
				/>
			)}
		</div>
	);
}
