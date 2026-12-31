"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Badge, Button, LoadingBlock, Modal, PageHeader, cx } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { useStore } from "@/features/store/useStore";
import { getTheme, saveTheme } from "../storefrontApi";
import { THEMES, getPreset } from "./presets";
import { ThemePreview } from "./ThemePreview";
import { usePlan } from "@/features/billing/usePlan";
import { BILLING_HREF } from "@/features/billing/Locked";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// A theme picture inside a small browser window, like a real site.
function BrowserFrame({ url, children, className }) {
	return (
		<div className={cx("overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-zinc-200", className)}>
			<div className="flex items-center gap-2 border-b border-zinc-100 bg-zinc-50 px-3 py-2">
				<span className="flex gap-1" aria-hidden>
					<span className="h-2 w-2 rounded-full bg-red-400" />
					<span className="h-2 w-2 rounded-full bg-amber-400" />
					<span className="h-2 w-2 rounded-full bg-emerald-400" />
				</span>
				<span className="mx-auto max-w-[70%] truncate rounded bg-white px-3 py-0.5 text-[10px] text-zinc-400 ring-1 ring-zinc-200">{url}</span>
			</div>
			{children}
		</div>
	);
}

function ApplyModal({ theme, busy, onApply, onClose }) {
	const [layout, setLayout] = useState("keep");
	const options = [
		{ value: "keep", title: "Keep my home page sections", text: "Only the look changes: colors, fonts, header, buttons and product cards." },
		{ value: "starter", title: `Also use ${theme.name}'s starting layout`, text: "Its suggested sections go into a draft. Your live home page stays the same until you publish it in Customize home." },
	];
	return (
		<Modal
			title={`Apply ${theme.name}?`}
			description="Your products, categories, banners, pages and menus are not changed."
			onClose={onClose}
			footer={
				<>
					<Button variant="ghost" onClick={onClose}>
						Cancel
					</Button>
					<Button loading={busy} onClick={() => onApply(layout)}>
						Apply {theme.name}
					</Button>
				</>
			}
		>
			<div className="space-y-3" role="radiogroup" aria-label="Home page layout">
				{options.map((o) => (
					<label
						key={o.value}
						className={cx(
							"flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors",
							layout === o.value ? "border-brand-500 bg-brand-50/60 ring-1 ring-brand-500" : "border-zinc-200 hover:bg-zinc-50",
						)}
					>
						<input type="radio" name="layout" value={o.value} checked={layout === o.value} onChange={() => setLayout(o.value)} className="mt-1 h-4 w-4 accent-brand-600" />
						<span>
							<span className="block text-sm font-semibold text-zinc-900">{o.title}</span>
							<span className="mt-0.5 block text-xs text-zinc-500">{o.text}</span>
						</span>
					</label>
				))}
				<p className="text-xs text-zinc-500">Brand color and style tweaks from Customize home are reset to {theme.name}&apos;s own look.</p>
			</div>
		</Modal>
	);
}

export function ThemesPage() {
	const { store } = useStore();
	const { can } = usePlan();
	const [saved, setSaved] = useState(null); // { key, primaryColor, style }
	const [applying, setApplying] = useState(null); // preset being applied
	const [busy, setBusy] = useState(false);
	const [notice, setNotice] = useState(null); // { text, draft }
	const [error, setError] = useState("");

	useEffect(() => {
		let cancelled = false;
		getTheme()
			.then((d) => !cancelled && setSaved(d.theme))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, []);

	async function apply(layout) {
		setBusy(true);
		setError("");
		try {
			const d = await saveTheme({ key: applying.key, layout });
			setSaved(d.theme);
			setNotice({ text: `${applying.name} is now live on your store.`, draft: layout === "starter" });
			setApplying(null);
			window.scrollTo({ top: 0, behavior: "smooth" });
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}

	if (!saved) {
		return (
			<div>
				<PageHeader title="Themes" />
				<Alert tone="error">{error}</Alert>
				{!error && <LoadingBlock />}
			</div>
		);
	}

	const active = getPreset(saved.key);
	const slug = store?.slug ?? "your-store";
	const url = (key) => `yoursite.com/${slug}${key ? `?preview=${key}` : ""}`;

	return (
		<div className="space-y-8">
			<PageHeader
				title="Themes"
				description="Each theme has its own colors, fonts, header, buttons and product cards. Your products, pages and menus always stay the same."
				actions={
					<Button href="/dashboard/storefront">
						<Icon name="pencil" className="h-4 w-4" />
						Customize home
					</Button>
				}
			/>

			<Alert tone="success" onDismiss={() => setNotice(null)}>
				{notice && (
					<>
						{notice.text}{" "}
						{notice.draft && (
							<>
								Its starting layout is waiting as a draft:{" "}
								<Link href="/dashboard/storefront" className="font-semibold underline">
									review and publish it in Customize home
								</Link>
								.
							</>
						)}
					</>
				)}
			</Alert>
			<Alert tone="error">{error}</Alert>

			{/* Current theme */}
			<section className="overflow-hidden rounded-2xl bg-linear-to-br from-zinc-900 via-[#2a1322] to-[#3d1630] text-white shadow-sm">
				<div className="grid items-center gap-8 p-6 md:grid-cols-[1fr_1.1fr] md:p-10">
					<div>
						<span className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white/80">
							<span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Current theme
						</span>
						<h2 className="mt-4 text-3xl font-semibold tracking-tight">{active.name}</h2>
						<p className="mt-2 max-w-md text-sm text-white/70">{active.description}</p>
						<p className="mt-4 text-xs text-white/50">
							{cap(active.header)} header · {cap(active.buttons)} buttons · {cap(active.cards)} product cards
						</p>
						<div className="mt-6 flex flex-wrap gap-2">
							<Button href="/dashboard/storefront">Customize</Button>
							<Button variant="secondary" href={`/${slug}`} target="_blank" rel="noreferrer">
								<Icon name="external" className="h-4 w-4" />
								View store
							</Button>
						</div>
					</div>
					<BrowserFrame url={url()} className="shadow-2xl ring-white/10">
						<ThemePreview theme={saved} storeName={store?.name} />
					</BrowserFrame>
				</div>
			</section>

			{/* Library */}
			<section>
				<div className="mb-4 flex items-end justify-between gap-4 border-b border-zinc-200 pb-3">
					<div>
						<h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">All themes ({THEMES.length})</h2>
						<p className="mt-1 text-sm text-zinc-500">Preview any theme on your real store before applying it.</p>
					</div>
				</div>
				<div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
					{THEMES.map((t) => {
						const isActive = t.key === saved.key;
						// Premium themes: Pro / Business only (a store keeps one it already uses).
						const locked = t.premium && !can("premiumThemes");
						return (
							<article
								key={t.key}
								className={cx(
									"flex flex-col overflow-hidden rounded-xl border bg-white transition-shadow hover:shadow-md",
									isActive ? "border-brand-500 ring-1 ring-brand-500" : "border-zinc-200",
								)}
							>
								<div className="bg-zinc-50 p-3">
									<BrowserFrame url={url(t.key)}>
										<ThemePreview theme={{ key: t.key }} storeName={store?.name} />
									</BrowserFrame>
								</div>
								<div className="flex flex-1 flex-col gap-3 p-4">
									<div className="flex items-start justify-between gap-2">
										<div>
											<div className="flex items-center gap-2">
												<h3 className="font-semibold text-zinc-900">{t.name}</h3>
												{isActive && <Badge tone="success">Active</Badge>}
												{t.premium && (
													<Badge tone="brand">
														{locked && <Icon name="lock" className="h-3 w-3" />}
														Pro
													</Badge>
												)}
											</div>
											<p className="mt-0.5 text-[11px] uppercase tracking-wide text-zinc-400">
												{cap(t.header)} header · {cap(t.cards)} cards
											</p>
										</div>
										<div className="flex gap-1 pt-1" aria-hidden="true">
											{[t.colors.background, t.colors.primary, t.colors.text].map((c, i) => (
												<span key={i} className="h-4 w-4 rounded-full ring-1 ring-zinc-200" style={{ background: c }} />
											))}
										</div>
									</div>
									<p className="flex-1 text-sm text-zinc-500">{t.description}</p>
									<div className="flex gap-2">
										{isActive ? (
											<Button className="flex-1" variant="secondary" href="/dashboard/storefront">
												Customize
											</Button>
										) : (
											<>
												<Button variant="secondary" href={`/${slug}?preview=${t.key}`} target="_blank" rel="noreferrer" aria-label={`Preview ${t.name} on your store`}>
													<Icon name="eye" className="h-4 w-4" />
													Preview
												</Button>
												{locked ? (
													<Button className="flex-1" href={BILLING_HREF}>
														Upgrade to apply
													</Button>
												) : (
													<Button className="flex-1" onClick={() => setApplying(t)}>
														Apply
													</Button>
												)}
											</>
										)}
									</div>
								</div>
							</article>
						);
					})}
				</div>
			</section>

			{applying && <ApplyModal theme={applying} busy={busy} onApply={apply} onClose={() => setApplying(null)} />}
		</div>
	);
}
