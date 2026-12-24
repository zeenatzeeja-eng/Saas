"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { sf } from "../sfClasses";

const pad = (n) => String(n).padStart(2, "0");

function parts(ms) {
	const s = Math.max(0, Math.floor(ms / 1000));
	return [
		{ label: "Days", value: Math.floor(s / 86400) },
		{ label: "Hours", value: Math.floor(s / 3600) % 24 },
		{ label: "Minutes", value: Math.floor(s / 60) % 60 },
		{ label: "Seconds", value: s % 60 },
	];
}

// Sale timer. The time is only drawn after the page loads (so server and
// browser agree), and the block disappears when the sale is over.
export function Countdown({ s }) {
	const end = Date.parse(s.endsAt);
	const [now, setNow] = useState(null);

	useEffect(() => {
		const tick = () => setNow(Date.now());
		tick();
		const t = setInterval(tick, 1000);
		return () => clearInterval(t);
	}, []);

	if (now !== null && now >= end) return null;
	const left = now === null ? null : parts(end - now);

	return (
		<section className={sf.container}>
			<div className="rounded-[var(--sf-radius)] bg-[var(--sf-primary)] px-6 py-10 text-center text-[var(--sf-on-primary)] sm:px-10">
				{s.title && <h2 className={`${sf.heading} text-2xl font-semibold sm:text-3xl`}>{s.title}</h2>}
				{s.text && <p className="mx-auto mt-2 max-w-xl opacity-90">{s.text}</p>}
				<div className="mt-6 flex justify-center gap-3 sm:gap-4" aria-live="off">
					{(left ?? parts(0)).map((p) => (
						<div key={p.label} className="min-w-16 rounded-[var(--sf-radius)] bg-white/15 px-3 py-3 sm:min-w-20">
							<div className="text-2xl font-semibold tabular-nums sm:text-4xl">{left ? pad(p.value) : "--"}</div>
							<div className="mt-1 text-[11px] uppercase tracking-wider opacity-80">{p.label}</div>
						</div>
					))}
				</div>
				{s.buttonLabel && s.link && (
					<Link
						href={s.link}
						className="mt-7 inline-flex items-center justify-center rounded-[var(--sf-btn-radius)] bg-[var(--sf-on-primary)] px-6 py-3 text-sm font-medium text-[var(--sf-primary)] transition-opacity hover:opacity-90"
					>
						{s.buttonLabel}
					</Link>
				)}
			</div>
		</section>
	);
}
