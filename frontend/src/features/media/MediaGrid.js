"use client";

import { useEffect, useState } from "react";
import { Alert, Button, EmptyState, LoadingBlock, cx } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { Pagination } from "@/features/products/Pagination";
import { IMAGE_ACCEPT, prepareImage } from "@/lib/prepareImage";
import { deleteMedia, listMedia, uploadMedia } from "./mediaApi";

const PAGE = 30;

// Upload + grid of the store's images. onPick makes it a picker; otherwise it manages the library.
export function MediaGrid({ onPick }) {
	const [page, setPage] = useState(1);
	const [data, setData] = useState(null);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const [copied, setCopied] = useState("");
	const [reload, setReload] = useState(0);

	useEffect(() => {
		let cancelled = false;
		listMedia(page, PAGE)
			.then((d) => !cancelled && setData(d))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [page, reload]);

	async function onUpload(e) {
		const files = [...(e.target.files ?? [])];
		e.target.value = "";
		if (!files.length) return;
		setBusy(true);
		setError("");
		try {
			for (const f of files) {
				let ready;
				try {
					ready = await prepareImage(f, { maxSide: 2400 });
				} catch (err) {
					throw new Error(`${f.name}: ${err.message}`);
				}
				await uploadMedia(ready);
			}
			setPage(1);
			setReload((n) => n + 1);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}

	async function remove(m) {
		if (!window.confirm("Delete this image? Pages or posts using it will show a broken image.")) return;
		try {
			await deleteMedia(m.id);
			setReload((n) => n + 1);
		} catch (err) {
			setError(err.message);
		}
	}

	async function copy(m) {
		await navigator.clipboard.writeText(m.url);
		setCopied(m.id);
		setTimeout(() => setCopied(""), 1500);
	}

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="text-sm text-zinc-500">{data ? `${data.total} images` : ""}</p>
				<label className={cx("inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-brand-700", busy && "pointer-events-none opacity-60")}>
					<Icon name="plus" className="h-4 w-4" />
					{busy ? "Uploading..." : "Upload images"}
					<input type="file" multiple accept={IMAGE_ACCEPT} onChange={onUpload} className="sr-only" />
				</label>
			</div>
			<Alert tone="error">{error}</Alert>
			{!data && !error && <LoadingBlock />}
			{data?.media.length === 0 && (
				<EmptyState icon={<Icon name="image" />} title="No images yet" description="Upload images here and reuse them in pages, blog posts and descriptions." />
			)}
			{data?.media.length > 0 && (
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
					{data.media.map((m) => (
						<figure key={m.id} className="group overflow-hidden rounded-lg border border-zinc-200 bg-white">
							<button
								type="button"
								onClick={() => onPick?.(m)}
								disabled={!onPick}
								className={cx("block aspect-square w-full bg-zinc-100", onPick && "hover:opacity-80")}
								aria-label={onPick ? `Use ${m.name || "image"}` : m.name}
							>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img src={m.url} alt={m.name} loading="lazy" className="h-full w-full object-cover" />
							</button>
							<figcaption className="flex items-center justify-between gap-1 px-2 py-1.5">
								<span className="truncate text-xs text-zinc-500">{m.name || "image"}</span>
								{!onPick && (
									<span className="flex shrink-0 gap-1">
										<Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => copy(m)}>
											{copied === m.id ? "Copied" : "Copy URL"}
										</Button>
										<button type="button" onClick={() => remove(m)} aria-label="Delete image" className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600">
											<Icon name="trash" className="h-4 w-4" />
										</button>
									</span>
								)}
							</figcaption>
						</figure>
					))}
				</div>
			)}
			{data && <Pagination page={page} limit={PAGE} total={data.total} onPageChange={setPage} />}
		</div>
	);
}
