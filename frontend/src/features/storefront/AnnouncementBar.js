"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Thin bar above the header on every storefront page. Several messages take
// turns every 4 seconds.
export function AnnouncementBar({ announcement }) {
	const messages = announcement?.messages ?? [];
	const [index, setIndex] = useState(0);

	useEffect(() => {
		if (messages.length < 2) return;
		const t = setInterval(() => setIndex((i) => (i + 1) % messages.length), 4000);
		return () => clearInterval(t);
	}, [messages.length]);

	if (!messages.length) return null;
	const m = messages[index % messages.length];
	return (
		<div className="bg-[var(--sf-accent)] px-4 py-2.5 text-center text-xs font-medium tracking-wide text-[var(--sf-on-accent)] sm:text-sm">
			<p key={index} className="animate-[fadeIn_.4s_ease]" aria-live="polite">
				{m.link ? (
					<Link href={m.link} className="underline-offset-4 hover:underline">
						{m.text}
					</Link>
				) : (
					m.text
				)}
			</p>
		</div>
	);
}
