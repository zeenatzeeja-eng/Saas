"use client";

import Link from "next/link";
import { useCustomer } from "./CustomerProvider";

// Person icon in the store header: account page when logged in, login otherwise.
export function AccountButton({ slug }) {
	const { customer } = useCustomer();
	const href = customer ? `/${slug}/account` : `/${slug}/account/login`;
	return (
		<Link
			href={href}
			aria-label={customer ? `My account (${customer.name})` : "Log in"}
			className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--sf-surface)]"
		>
			<svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
				<circle cx="12" cy="8" r="4" />
				<path d="M4 21a8 8 0 0 1 16 0" />
			</svg>
		</Link>
	);
}
