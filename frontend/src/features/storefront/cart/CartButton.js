"use client";

import Link from "next/link";
import { useCart } from "./CartProvider";

// Bag icon with the number of items, in the store header.
export function CartButton({ slug }) {
	const { count } = useCart();
	return (
		<Link
			href={`/${slug}/cart`}
			aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
			className="relative inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--sf-surface)]"
		>
			<svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
				<path d="M6 7h12l-1 13H7L6 7z" />
				<path d="M9 7a3 3 0 0 1 6 0" />
			</svg>
			{count > 0 && (
				<span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--sf-primary)] px-1 text-[11px] font-semibold text-[var(--sf-on-primary)]">
					{count}
				</span>
			)}
		</Link>
	);
}
