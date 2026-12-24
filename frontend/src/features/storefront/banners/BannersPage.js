"use client";

import { useEffect, useState } from "react";
import {
	Alert,
	Badge,
	Button,
	Card,
	Drawer,
	EmptyState,
	Field,
	Input,
	LoadingBlock,
	PageHeader,
	SegmentedControl,
	Switch,
} from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { getAppearance, saveAppearance, uploadBannerImage } from "../storefrontApi";
import { EMPTY_APPEARANCE, isSafeLink } from "../appearanceUtils";
import { IMAGE_ACCEPT, prepareImage } from "@/lib/prepareImage";

const MAX_BANNERS = 8;

const DEVICES = [
	{ value: "Desktop", label: "Desktop", icon: <Icon name="layout" className="h-4 w-4" /> },
	{ value: "Mobile", label: "Mobile", icon: <Icon name="grid" className="h-4 w-4" /> },
];

const EMPTY_FORM = {
	image: "",
	device: "Desktop",
	show: true,
	link: "",
	title: "",
	text: "",
	buttonLabel: "",
};

// Add or edit one banner. A new banner needs an image; an existing one can keep its image.
function BannerEditor({ banner, onSave, onClose }) {
	const [form, setForm] = useState(banner ?? EMPTY_FORM);
	const [file, setFile] = useState(null);
	const [preview, setPreview] = useState("");
	const [inputKey, setInputKey] = useState(0);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		return () => {
			if (preview) URL.revokeObjectURL(preview);
		};
	}, [preview]);

	const set = (patch) => setForm((f) => ({ ...f, ...patch }));

	async function pickImage(e) {
		const picked = e.target.files?.[0];
		setInputKey((k) => k + 1); // the same file can be picked again
		if (!picked) return;
		setError("");
		setBusy(true);
		try {
			const ready = await prepareImage(picked, { maxSide: 2400 });
			setFile(ready);
			setPreview(URL.createObjectURL(ready));
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}

	async function handleSave() {
		if (!file && !form.image) return setError("Choose a banner image");
		const link = form.link.trim();
		if (link && !isSafeLink(link)) {
			return setError("Link must start with / (like /sale) or be a full https:// address");
		}
		setBusy(true);
		setError("");
		try {
			// Upload first, then save the banner with its permanent URL.
			const image = file ? (await uploadBannerImage(file)).url : form.image;
			const problem = await onSave({ ...form, image, link });
			if (problem) setError(problem);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}

	const shown = preview || form.image;
	const ratio = form.device === "Mobile" ? "aspect-[4/5] max-w-[220px]" : "aspect-[3/1]";

	return (
		<Drawer
			wide
			title={banner ? "Edit banner" : "Add banner"}
			description="Large images at the top of your home page."
			onClose={onClose}
			footer={
				<>
					<Button variant="secondary" onClick={onClose} disabled={busy}>
						Cancel
					</Button>
					<Button onClick={handleSave} loading={busy}>
						{busy ? "Saving..." : "Save banner"}
					</Button>
				</>
			}
		>
			<div className="space-y-6">
				<Field label="Show on">
					<SegmentedControl
						label="Device"
						options={DEVICES}
						value={form.device}
						onChange={(device) => set({ device })}
					/>
				</Field>

				<Field
					label="Image"
					hint={
						form.device === "Mobile"
							? "Portrait image, 1080 × 1350 px recommended. JPG, PNG or WebP. Big photos are resized automatically."
							: "Wide image, 1920 × 640 px recommended. JPG, PNG or WebP. Big photos are resized automatically."
					}
				>
					<label
						className={`relative flex w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 text-sm text-zinc-500 transition-colors hover:border-brand-400 hover:bg-brand-50/40 ${ratio}`}
					>
						{shown ? (
							<>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img src={shown} alt="Banner preview" className="h-full w-full object-cover" />
								{(form.title || form.text) && (
									<span className="absolute inset-0 flex flex-col justify-center bg-gradient-to-r from-black/55 to-transparent px-6 text-left text-white">
										<span className="text-lg font-semibold">{form.title}</span>
										<span className="text-xs opacity-90">{form.text}</span>
									</span>
								)}
								<span className="absolute bottom-2 right-2 rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-zinc-700 shadow">
									Change image
								</span>
							</>
						) : (
							<>
								<Icon name="image" className="mb-2 h-8 w-8 text-zinc-400" />
								<span className="font-medium text-zinc-700">Click to upload an image</span>
							</>
						)}
						<input
							key={inputKey}
							type="file"
							accept={IMAGE_ACCEPT}
							onChange={pickImage}
							className="sr-only"
						/>
					</label>
				</Field>

				<div className="grid gap-4 sm:grid-cols-2">
					<Field label="Heading" htmlFor="banner-title" optional>
						<Input id="banner-title" value={form.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} placeholder="Summer glow sale" />
					</Field>
					<Field label="Button text" htmlFor="banner-button" optional hint="Shown only when the banner has a link.">
						<Input id="banner-button" value={form.buttonLabel} maxLength={30} onChange={(e) => set({ buttonLabel: e.target.value })} placeholder="Shop now" />
					</Field>
				</div>
				<Field label="Text" htmlFor="banner-text" optional>
					<Input id="banner-text" value={form.text} maxLength={160} onChange={(e) => set({ text: e.target.value })} placeholder="Up to 40% off on selected serums" />
				</Field>
				<Field
					label="Link"
					htmlFor="banner-link"
					optional
					hint="Where the banner goes when clicked, e.g. /your-store/categories/serums"
				>
					<Input id="banner-link" value={form.link} maxLength={200} onChange={(e) => set({ link: e.target.value })} placeholder="/your-store/categories/serums" />
				</Field>

				<Switch
					label="Visible on store"
					description="Turn off to keep this banner saved but hidden from customers."
					checked={form.show}
					onChange={(show) => set({ show })}
				/>

				<Alert tone="error">{error}</Alert>
			</div>
		</Drawer>
	);
}

export function BannersPage() {
	const [current, setCurrent] = useState(EMPTY_APPEARANCE);
	const [loaded, setLoaded] = useState(false);
	const [editor, setEditor] = useState(null); // { index } or null; index null = new
	const [notice, setNotice] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	// Nothing can be saved before this loads, otherwise the empty starting
	// state would overwrite the store's pages and menus.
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

	// Saves the whole appearance so pages and menus are kept. Returns an error message or "".
	async function persist(banners, message) {
		if (!loaded) return "Still loading, try again";
		setBusy(true);
		setNotice("");
		setError("");
		try {
			const data = await saveAppearance({ banners, pages: current.pages, menus: current.menus });
			setCurrent(data);
			setNotice(message);
			return "";
		} catch (err) {
			return err.message;
		} finally {
			setBusy(false);
		}
	}

	async function run(banners, message) {
		const problem = await persist(banners, message);
		if (problem) setError(problem);
	}

	const banners = current.banners;
	const full = banners.length >= MAX_BANNERS;

	function move(index, dir) {
		const next = [...banners];
		const target = index + dir;
		if (target < 0 || target >= next.length) return;
		[next[index], next[target]] = [next[target], next[index]];
		run(next, "Banner order saved");
	}

	return (
		<div>
			<PageHeader
				title="Banners"
				description="Big images at the top of your home page. Add separate banners for desktop and mobile for the best look."
				actions={
					<Button onClick={() => setEditor({ index: null })} disabled={!loaded || full || busy}>
						<Icon name="plus" className="h-4 w-4" />
						Add banner
					</Button>
				}
			/>

			<div className="space-y-4">
				<Alert tone="success" onDismiss={() => setNotice("")}>
					{notice}
				</Alert>
				<Alert tone="error">{error}</Alert>
				{full && (
					<Alert tone="info">
						You have {MAX_BANNERS} banners, the maximum. Remove one to add another.
					</Alert>
				)}

				{!loaded && !error && <LoadingBlock />}

				{loaded && banners.length === 0 && (
					<Card>
						<EmptyState
							icon={<Icon name="image" />}
							title="No banners yet"
							description="A banner is the first thing customers see. Show a sale, a new launch or your best seller."
							action={
								<Button onClick={() => setEditor({ index: null })}>
									<Icon name="plus" className="h-4 w-4" />
									Add your first banner
								</Button>
							}
						/>
					</Card>
				)}

				{loaded && banners.length > 0 && (
					<Card className="divide-y divide-zinc-100">
						{banners.map((b, i) => (
							<div key={`${b.image}-${i}`} className="flex flex-wrap items-center gap-4 p-4">
								<div className="flex flex-col">
									<button type="button" onClick={() => move(i, -1)} disabled={busy || i === 0} aria-label="Move up" className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-30">
										<Icon name="up" className="h-4 w-4" />
									</button>
									<button type="button" onClick={() => move(i, 1)} disabled={busy || i === banners.length - 1} aria-label="Move down" className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-30">
										<Icon name="down" className="h-4 w-4" />
									</button>
								</div>
								<div className={`shrink-0 overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-200 ${b.device === "Mobile" ? "aspect-[4/5] w-16" : "aspect-[3/1] w-48"}`}>
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img src={b.image} alt="" className="h-full w-full object-cover" />
								</div>
								<div className="min-w-0 flex-1">
									<p className="truncate text-sm font-medium text-zinc-900">
										{b.title || `Banner ${i + 1}`}
									</p>
									<div className="mt-1 flex flex-wrap items-center gap-2">
										<Badge tone="neutral">{b.device}</Badge>
										{!b.show && <Badge tone="warning">Hidden</Badge>}
										{b.link && <span className="truncate text-xs text-zinc-500">→ {b.link}</span>}
									</div>
								</div>
								<div className="flex gap-2">
									<Button
										size="sm"
										variant="secondary"
										onClick={() =>
											run(
												banners.map((x, j) => (j === i ? { ...x, show: !x.show } : x)),
												b.show ? "Banner hidden" : "Banner visible",
											)
										}
										disabled={busy}
									>
										{b.show ? "Hide" : "Show"}
									</Button>
									<Button size="sm" variant="secondary" onClick={() => setEditor({ index: i })} disabled={busy}>
										<Icon name="pencil" className="h-3.5 w-3.5" />
										Edit
									</Button>
									<Button
										size="sm"
										variant="danger-outline"
										aria-label="Delete banner"
										disabled={busy}
										onClick={() => {
											if (window.confirm("Delete this banner?")) {
												run(banners.filter((_, j) => j !== i), "Banner deleted");
											}
										}}
									>
										<Icon name="trash" className="h-3.5 w-3.5" />
									</Button>
								</div>
							</div>
						))}
					</Card>
				)}
			</div>

			{editor && (
				<BannerEditor
					banner={editor.index === null ? null : banners[editor.index]}
					onClose={() => setEditor(null)}
					onSave={async (banner) => {
						const next =
							editor.index === null
								? [...banners, banner]
								: banners.map((b, j) => (j === editor.index ? banner : b));
						const problem = await persist(next, editor.index === null ? "Banner added" : "Banner updated");
						if (!problem) setEditor(null);
						return problem;
					}}
				/>
			)}
		</div>
	);
}
