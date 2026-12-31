"use client";

import { useCallback, useEffect, useState } from "react";
import { StoreShell } from "../StoreShell";
import { getHomePreview } from "../storefrontApi";
import { HomeSections } from "./HomeSections";

// Messages from the Customize screen (same site only).
export const PREVIEW_RELOAD = "home-preview:reload";
export const PREVIEW_SCROLL = "home-preview:scroll";

function scrollToSection(id) {
	const el = id && document.querySelector(`[data-section-id="${CSS.escape(id)}"]`);
	el?.scrollIntoView({ behavior: "smooth", block: "start" });
}

// The seller's home page built from the draft. Links are switched off so a
// click never leaves the preview.
export function HomePreview() {
	const [data, setData] = useState(null);
	const [error, setError] = useState("");

	const load = useCallback(() => {
		getHomePreview()
			.then((d) => {
				setData(d);
				setError("");
			})
			.catch((err) => setError(err.message));
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	useEffect(() => {
		const onMessage = (e) => {
			if (e.origin !== window.location.origin) return;
			if (e.data?.type === PREVIEW_RELOAD) load();
			if (e.data?.type === PREVIEW_SCROLL) scrollToSection(e.data.id);
		};
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, [load]);

	if (error && !data) {
		return <p className="p-10 text-center text-sm text-zinc-500">{error}. Sign in to your dashboard to see the preview.</p>;
	}
	if (!data) return <p className="p-10 text-center text-sm text-zinc-500">Loading preview…</p>;

	return (
		<div
			onClickCapture={(e) => {
				if (e.target.closest("a")) e.preventDefault();
			}}
			onSubmitCapture={(e) => e.preventDefault()}
		>
			<StoreShell data={data} preview>
				<HomeSections sections={data.sections} slug={data.store.slug} />
			</StoreShell>
		</div>
	);
}
