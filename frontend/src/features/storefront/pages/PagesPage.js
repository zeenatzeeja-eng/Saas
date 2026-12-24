"use client";

import { useEffect, useState } from "react";
import {
	Alert,
	Badge,
	Button,
	Card,
	EmptyState,
	LoadingBlock,
	PageHeader,
} from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { useStore } from "@/features/store/useStore";
import { getAppearance, saveAppearance } from "../storefrontApi";
import { EMPTY_APPEARANCE, menuPlaces, relinkMenus } from "../appearanceUtils";
import { PageEditor } from "./PageEditor";

export function PagesPage() {
	const { store } = useStore();
	const [current, setCurrent] = useState(EMPTY_APPEARANCE);
	const [loaded, setLoaded] = useState(false);
	// null = list, "new" = new page, object = page being edited
	const [editing, setEditing] = useState(null);
	const [notice, setNotice] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let cancelled = false;
		getAppearance()
			.then((d) => {
				if (cancelled) return;
				setCurrent(d);
				setLoaded(true);
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	async function persist(pages, menus, message) {
		setBusy(true);
		setNotice("");
		setError("");
		try {
			const saved = await saveAppearance({ banners: current.banners, pages, menus });
			setCurrent(saved);
			setEditing(null);
			setNotice(message);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}

	async function handleSavePage(data) {
		const isEdit = editing && editing !== "new";
		const nextPages = isEdit
			? current.pages.map((p) => (p.slug === editing.slug ? data : p))
			: [...current.pages, data];
		const nextMenus =
			isEdit && editing.slug !== data.slug
				? relinkMenus(current.menus, editing.slug, data.slug)
				: current.menus;
		await persist(nextPages, nextMenus, `"${data.title}" saved`);
	}

	async function handleDelete(page) {
		if (!window.confirm(`Delete the page "${page.title}"? Menu links to it are removed too.`)) {
			return;
		}
		await persist(
			current.pages.filter((p) => p.slug !== page.slug),
			relinkMenus(current.menus, page.slug, null),
			`"${page.title}" deleted`,
		);
	}

	// One click: put this page at the end of the header or footer menu.
	async function addToMenu(page, where) {
		const item = { label: page.title, targetType: "page", targetRef: page.slug, url: "" };
		await persist(
			current.pages,
			{ ...current.menus, [where]: [...current.menus[where], item] },
			`"${page.title}" added to the ${where} menu`,
		);
	}

	if (editing) {
		return (
			<PageEditor
				key={editing === "new" ? "new" : editing.slug}
				page={editing === "new" ? null : editing}
				pages={current.pages}
				storeSlug={store?.slug}
				onSave={handleSavePage}
				onCancel={() => {
					setError("");
					setEditing(null);
				}}
				busy={busy}
				error={error}
			/>
		);
	}

	return (
		<div>
			<PageHeader
				title="Pages"
				description="Write your story, FAQs, shipping and return policies. Link pages from the navigation menu."
				actions={
					<Button
						onClick={() => {
							setNotice("");
							setError("");
							setEditing("new");
						}}
						disabled={!loaded}
					>
						<Icon name="plus" className="h-4 w-4" />
						New page
					</Button>
				}
			/>

			<div className="space-y-4">
				<Alert tone="success" onDismiss={() => setNotice("")}>
					{notice}
				</Alert>
				<Alert tone="error">{error}</Alert>

				{!loaded && !error && <LoadingBlock />}

				{loaded && current.pages.length === 0 && (
					<Card>
						<EmptyState
							icon={<Icon name="page" />}
							title="No pages yet"
							description="Most stores add About us, FAQs, Shipping policy and Return policy."
							action={
								<Button onClick={() => setEditing("new")}>
									<Icon name="plus" className="h-4 w-4" />
									Create your first page
								</Button>
							}
						/>
					</Card>
				)}

				{loaded && current.pages.length > 0 && (
					<Card className="divide-y divide-zinc-100">
						{current.pages.map((p) => {
							const places = menuPlaces(current.menus, p.slug);
							return (
								<div key={p.slug} className="flex flex-wrap items-center gap-4 px-5 py-4">
									<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500">
										<Icon name="page" />
									</div>
									<div className="min-w-0 flex-1">
										<div className="flex flex-wrap items-center gap-2">
											<p className="font-medium text-zinc-900">{p.title}</p>
											<Badge tone={p.published ? "success" : "neutral"}>
												{p.published ? "Published" : "Draft"}
											</Badge>
										</div>
										<p className="mt-0.5 truncate text-xs text-zinc-500">
											/{store?.slug}/pages/{p.slug} ·{" "}
											{places ? `In ${places} menu` : "Not in any menu"}
										</p>
									</div>
									<div className="flex flex-wrap gap-2">
										{!places && (
											<>
												<Button size="sm" variant="secondary" onClick={() => addToMenu(p, "header")} disabled={busy}>
													Add to header
												</Button>
												<Button size="sm" variant="secondary" onClick={() => addToMenu(p, "footer")} disabled={busy}>
													Add to footer
												</Button>
											</>
										)}
										{store && p.published && (
											<Button
												size="sm"
												variant="ghost"
												href={`/${store.slug}/pages/${p.slug}`}
												target="_blank"
												rel="noreferrer"
											>
												View
											</Button>
										)}
										<Button size="sm" variant="secondary" onClick={() => setEditing(p)} disabled={busy}>
											<Icon name="pencil" className="h-3.5 w-3.5" />
											Edit
										</Button>
										<Button
											size="sm"
											variant="danger-outline"
											onClick={() => handleDelete(p)}
											disabled={busy}
											aria-label={`Delete ${p.title}`}
										>
											<Icon name="trash" className="h-3.5 w-3.5" />
										</Button>
									</div>
								</div>
							);
						})}
					</Card>
				)}
			</div>
		</div>
	);
}
