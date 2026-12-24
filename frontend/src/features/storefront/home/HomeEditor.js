"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Badge, Button, Card, LoadingBlock, Modal, PageHeader } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/features/shell/Icons";
import { useStore } from "@/features/store/useStore";
import { listCategories } from "@/features/categories/categoriesApi";
import { flattenCategories } from "@/features/categories/flattenCategories";
import { discardHomeDraft, getHome, getTheme, publishHome, saveHomeDraft } from "../storefrontApi";
import { DEFAULT_STYLE, StyleSettings } from "./StyleSettings";
import { getPreset } from "../themes/presets";
import { MAX_SECTIONS, newSection, SECTION_GROUPS, SECTION_TYPES, sectionSummary } from "./sectionTypes";
import { AnnouncementSettings, SectionSettings } from "./SectionSettings";
import { PREVIEW_RELOAD, PREVIEW_SCROLL } from "./HomePreview";

const DESKTOP_WIDTH = 1280;
const ANNOUNCEMENT = "announcement";
const STYLE = "style";

// Older layouts have no style yet.
const withStyle = (layout) => ({ ...layout, style: { ...DEFAULT_STYLE, ...(layout.style ?? {}) } });
const iconButton = "rounded-md p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-30";

function AddSectionModal({ onAdd, onClose }) {
	return (
		<Modal title="Add a section" description="Pick a block for your home page. You can change it after adding." size="lg" onClose={onClose}>
			<div className="space-y-5">
				{SECTION_GROUPS.map((g) => (
					<div key={g.key}>
						<p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">{g.label}</p>
						<div className="grid gap-3 sm:grid-cols-2">
							{Object.entries(SECTION_TYPES)
								.filter(([, t]) => t.group === g.key)
								.map(([type, t]) => (
									<button
										key={type}
										type="button"
										onClick={() => onAdd(type)}
										className="flex items-start gap-3 rounded-xl border border-zinc-200 p-4 text-left transition hover:border-brand-400 hover:bg-brand-50/50"
									>
										<span className="rounded-lg bg-brand-50 p-2 text-brand-700">
											<Icon name={t.icon} className="h-5 w-5" />
										</span>
										<span>
											<span className="block text-sm font-semibold text-zinc-900">{t.label}</span>
											<span className="mt-0.5 block text-xs text-zinc-500">{t.description}</span>
										</span>
									</button>
								))}
						</div>
					</div>
				))}
			</div>
		</Modal>
	);
}

// The storefront rendered in a frame. Desktop is drawn at 1280px and scaled
// down to fit, so the seller sees the real desktop layout.
function PreviewFrame({ slug, device, frameRef }) {
	const box = useRef(null);
	const [width, setWidth] = useState(0);
	useEffect(() => {
		const el = box.current;
		if (!el) return;
		const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
		ro.observe(el);
		return () => ro.disconnect();
	}, []);

	const height = 720;
	const scale = device === "desktop" && width ? Math.min(1, width / DESKTOP_WIDTH) : 1;
	const frameWidth = device === "desktop" ? DESKTOP_WIDTH : 390;
	return (
		<div ref={box} className="w-full overflow-hidden rounded-b-xl bg-zinc-100" style={{ height }}>
			<div className="mx-auto" style={{ width: frameWidth * scale, height }}>
				<iframe
					ref={frameRef}
					title="Store preview"
					src={`/${slug}/customize-preview`}
					className="origin-top-left border-0 bg-white"
					style={{ width: frameWidth, height: height / scale, transform: `scale(${scale})` }}
				/>
			</div>
		</div>
	);
}

export function HomeEditor() {
	const { store } = useStore();
	const [layout, setLayout] = useState(null); // { announcement, sections }
	const [hasDraft, setHasDraft] = useState(false);
	const [categories, setCategories] = useState([]);
	const [themeKey, setThemeKey] = useState("blush");
	const [selected, setSelected] = useState(null); // section id | "announcement" | null
	const [adding, setAdding] = useState(false);
	const [confirmDiscard, setConfirmDiscard] = useState(false);
	const [device, setDevice] = useState("desktop");
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [version, setVersion] = useState(0); // bumps on every edit
	const [savedVersion, setSavedVersion] = useState(0);
	const [saving, setSaving] = useState(false);
	const [busy, setBusy] = useState(false);
	const frameRef = useRef(null);
	const saveChain = useRef(Promise.resolve());
	const dragIndex = useRef(null);

	const tellPreview = (message) => frameRef.current?.contentWindow?.postMessage(message, window.location.origin);

	useEffect(() => {
		let cancelled = false;
		Promise.all([getHome(), listCategories(), getTheme()])
			.then(([home, cats, t]) => {
				if (cancelled) return;
				setLayout(withStyle(structuredClone(home.draft ?? home.live)));
				setThemeKey(t.theme.key);
				setHasDraft(Boolean(home.draft));
				setCategories(flattenCategories(cats.categories));
			})
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, []);

	// Autosave the draft shortly after the last change, then refresh the preview.
	useEffect(() => {
		if (version === 0 || !layout) return;
		const snapshot = layout;
		const v = version;
		const t = setTimeout(() => {
			setSaving(true);
			saveChain.current = saveChain.current
				.then(() => saveHomeDraft(snapshot))
				.then(() => {
					setHasDraft(true);
					setSavedVersion((sv) => Math.max(sv, v));
					setError("");
					tellPreview({ type: PREVIEW_RELOAD });
				})
				.catch((err) => setError(err.message))
				.finally(() => setSaving(false));
		}, 600);
		return () => clearTimeout(t);
	}, [layout, version]);

	const edit = (next) => {
		setLayout(next);
		setVersion((v) => v + 1);
		setNotice("");
	};
	const sections = layout?.sections ?? [];
	const updateSection = (updated) => edit({ ...layout, sections: sections.map((s) => (s.id === updated.id ? updated : s)) });
	const move = (from, to) => {
		if (to < 0 || to >= sections.length || from === to) return;
		const next = [...sections];
		const [item] = next.splice(from, 1);
		next.splice(to, 0, item);
		edit({ ...layout, sections: next });
	};
	const remove = (id) => {
		edit({ ...layout, sections: sections.filter((s) => s.id !== id) });
		if (selected === id) setSelected(null);
	};
	const add = (type) => {
		const section = newSection(type);
		const at = sections.findIndex((s) => s.id === selected);
		const next = [...sections];
		next.splice(at >= 0 ? at + 1 : next.length, 0, section);
		edit({ ...layout, sections: next });
		setAdding(false);
		setSelected(section.id);
	};
	const select = (id) => {
		setSelected(id);
		if (id && id !== ANNOUNCEMENT && id !== STYLE) tellPreview({ type: PREVIEW_SCROLL, id });
	};

	const publish = async () => {
		setBusy(true);
		try {
			await saveChain.current;
			await publishHome();
			setHasDraft(false);
			setNotice("Published. Shoppers now see your new home page.");
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	};

	const discard = async () => {
		setBusy(true);
		try {
			await saveChain.current;
			await discardHomeDraft();
			const home = await getHome();
			setLayout(withStyle(structuredClone(home.live)));
			setHasDraft(false);
			setSelected(null);
			setConfirmDiscard(false);
			setNotice("Changes discarded.");
			tellPreview({ type: PREVIEW_RELOAD });
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	};

	if (!layout) {
		return error ? <Alert tone="error">{error}</Alert> : <LoadingBlock label="Loading your home page…" />;
	}

	const pending = saving || savedVersion < version;
	const current = sections.find((s) => s.id === selected);
	const status = pending ? "Saving draft…" : hasDraft ? "Draft saved · not published yet" : "Published · shoppers see this";

	return (
		<div className="space-y-5">
			<PageHeader
				title="Customize home page"
				description="Add, arrange and edit the blocks of your home page. Changes stay in a draft until you publish."
				actions={
					<>
						<Button variant="secondary" href={`/${store?.slug}`} target="_blank">
							<Icon name="external" className="h-4 w-4" />
							View store
						</Button>
						<Button variant="ghost" disabled={!hasDraft || busy} onClick={() => setConfirmDiscard(true)}>
							Discard
						</Button>
						<Button disabled={!hasDraft || pending || busy || Boolean(error)} onClick={publish}>
							Publish
						</Button>
					</>
				}
			/>

			<Alert tone="success" onDismiss={() => setNotice("")}>
				{notice}
			</Alert>
			<Alert tone="error">{error}</Alert>

			<div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
				{/* Left: section list, or the settings of the chosen section */}
				<Card className="overflow-hidden p-0 lg:sticky lg:top-4">
					{selected ? (
						<div>
							<div className="flex items-center gap-2 border-b border-zinc-200 px-4 py-3">
								<button type="button" onClick={() => setSelected(null)} className={iconButton} aria-label="Back to sections">
									‹
								</button>
								<p className="text-sm font-semibold text-zinc-900">
									{selected === ANNOUNCEMENT ? "Announcement bar" : selected === STYLE ? "Theme style" : SECTION_TYPES[current?.type]?.label}
								</p>
							</div>
							<div className="max-h-[640px] space-y-4 overflow-y-auto p-4">
								{selected === ANNOUNCEMENT ? (
									<AnnouncementSettings value={layout.announcement} categories={categories} onChange={(a) => edit({ ...layout, announcement: a })} />
								) : selected === STYLE ? (
									<StyleSettings value={layout.style} themeKey={themeKey} onChange={(style) => edit({ ...layout, style })} />
								) : current ? (
									<SectionSettings section={current} categories={categories} onChange={updateSection} />
								) : null}
							</div>
						</div>
					) : (
						<div>
							<div className="border-b border-zinc-200 px-4 py-3">
								<p className="text-sm font-semibold text-zinc-900">Home page</p>
								<p className="text-xs text-zinc-500">Drag to reorder. Click a block to edit it.</p>
							</div>
							<ul className="max-h-[640px] overflow-y-auto p-2">
								<li>
									<button type="button" onClick={() => select(ANNOUNCEMENT)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-zinc-50">
										<span className="rounded-md bg-zinc-100 p-1.5 text-zinc-600">
											<Icon name="megaphone" className="h-4 w-4" />
										</span>
										<span className="min-w-0 flex-1">
											<span className="block text-sm font-medium text-zinc-900">Announcement bar</span>
											<span className="block truncate text-xs text-zinc-500">{layout.announcement.enabled ? layout.announcement.messages[0]?.text || "On" : "Off"}</span>
										</span>
										<Badge tone={layout.announcement.enabled ? "success" : "neutral"}>{layout.announcement.enabled ? "On" : "Off"}</Badge>
									</button>
								</li>
								<li className="mx-2 my-1 border-t border-dashed border-zinc-200" aria-hidden />
								{sections.map((s, i) => {
									const t = SECTION_TYPES[s.type];
									return (
										<li
											key={s.id}
											draggable
											onDragStart={() => (dragIndex.current = i)}
											onDragOver={(e) => e.preventDefault()}
											onDrop={() => {
												move(dragIndex.current, i);
												dragIndex.current = null;
											}}
											className={cx("group flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-zinc-50", !s.enabled && "opacity-50")}
										>
											<span className="cursor-grab select-none text-zinc-300" aria-hidden>
												⋮⋮
											</span>
											<button type="button" onClick={() => select(s.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
												<span className="rounded-md bg-brand-50 p-1.5 text-brand-700">
													<Icon name={t.icon} className="h-4 w-4" />
												</span>
												<span className="min-w-0">
													<span className="block text-sm font-medium text-zinc-900">{t.label}</span>
													<span className="block truncate text-xs text-zinc-500">{sectionSummary(s)}</span>
												</span>
											</button>
											<span className="flex items-center opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
												<button type="button" className={iconButton} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${t.label} up`}>
													<Icon name="up" className="h-4 w-4" />
												</button>
												<button type="button" className={iconButton} disabled={i === sections.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${t.label} down`}>
													<Icon name="down" className="h-4 w-4" />
												</button>
												<button type="button" className={iconButton} onClick={() => updateSection({ ...s, enabled: !s.enabled })} aria-label={s.enabled ? `Hide ${t.label}` : `Show ${t.label}`} title={s.enabled ? "Hide" : "Show"}>
													<Icon name="eye" className="h-4 w-4" />
												</button>
												<button type="button" className={iconButton} onClick={() => remove(s.id)} aria-label={`Delete ${t.label}`} title="Delete">
													<Icon name="trash" className="h-4 w-4" />
												</button>
											</span>
										</li>
									);
								})}
								{sections.length === 0 && <li className="px-3 py-6 text-center text-sm text-zinc-500">Your home page is empty. Add a section to begin.</li>}
							</ul>
							<div className="space-y-2 border-t border-zinc-200 p-3">
								<Button className="w-full" variant="secondary" disabled={sections.length >= MAX_SECTIONS} onClick={() => setAdding(true)}>
									<Icon name="plus" className="h-4 w-4" />
									Add section
								</Button>
								<button type="button" onClick={() => select(STYLE)} className="flex w-full items-center gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 text-left hover:bg-zinc-50">
									<span className="rounded-md bg-zinc-100 p-1.5 text-zinc-600">
										<Icon name="palette" className="h-4 w-4" />
									</span>
									<span className="min-w-0 flex-1">
										<span className="block text-sm font-medium text-zinc-900">Theme style</span>
										<span className="block truncate text-xs text-zinc-500">{getPreset(themeKey).name} · colors, fonts, buttons, cards, header</span>
									</span>
									<span className="h-5 w-5 rounded-full ring-1 ring-zinc-200" style={{ background: layout.style.primaryColor ?? getPreset(themeKey).colors.primary }} aria-hidden />
								</button>
							</div>
						</div>
					)}
				</Card>

				{/* Right: live preview */}
				<Card className="overflow-hidden p-0">
					<div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-2.5">
						<p className={cx("text-xs", pending ? "text-zinc-500" : hasDraft ? "text-amber-700" : "text-emerald-700")} aria-live="polite">
							● {status}
						</p>
						<div className="flex rounded-lg border border-zinc-200 p-0.5" role="radiogroup" aria-label="Preview size">
							{["desktop", "mobile"].map((d) => (
								<button
									key={d}
									type="button"
									role="radio"
									aria-checked={device === d}
									onClick={() => setDevice(d)}
									className={cx("rounded-md px-3 py-1 text-xs font-medium capitalize", device === d ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100")}
								>
									{d}
								</button>
							))}
						</div>
					</div>
					{store?.slug && <PreviewFrame slug={store.slug} device={device} frameRef={frameRef} />}
				</Card>
			</div>

			{adding && <AddSectionModal onAdd={add} onClose={() => setAdding(false)} />}
			{confirmDiscard && (
				<Modal
					title="Discard your changes?"
					description="Your home page goes back to the version shoppers see now. This cannot be undone."
					onClose={() => setConfirmDiscard(false)}
					footer={
						<>
							<Button variant="ghost" onClick={() => setConfirmDiscard(false)}>
								Keep editing
							</Button>
							<Button variant="danger" disabled={busy} onClick={discard}>
								Discard changes
							</Button>
						</>
					}
				/>
			)}
		</div>
	);
}
