"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/useAuth";
import { useStore } from "@/features/store/useStore";
import { buttonClass } from "@/components/ui";
import { titleForPath } from "./navItems";
import { Icon } from "./Icons";

function initials(name = "") {
	return (
		name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((w) => w[0].toUpperCase())
			.join("") || "?"
	);
}

// Avatar button that opens a small account menu.
function AccountMenu() {
	const { user, signOut } = useAuth();
	const [open, setOpen] = useState(false);
	const ref = useRef(null);

	useEffect(() => {
		if (!open) return;
		function onDown(e) {
			if (!ref.current?.contains(e.target)) setOpen(false);
		}
		function onKey(e) {
			if (e.key === "Escape") setOpen(false);
		}
		document.addEventListener("mousedown", onDown);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDown);
			document.removeEventListener("keydown", onKey);
		};
	}, [open]);

	return (
		<div className="relative" ref={ref}>
			<button
				type="button"
				onClick={() => setOpen((v) => !v)}
				aria-haspopup="menu"
				aria-expanded={open}
				aria-label="Account menu"
				className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white ring-2 ring-white hover:ring-zinc-200"
			>
				{initials(user?.name)}
			</button>
			{open && (
				<div
					role="menu"
					className="absolute right-0 z-30 mt-2 w-60 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg"
				>
					<div className="border-b border-zinc-100 px-4 py-3">
						<p className="truncate text-sm font-medium text-zinc-900">{user?.name}</p>
						<p className="truncate text-xs text-zinc-500">{user?.email}</p>
					</div>
					<button
						type="button"
						role="menuitem"
						onClick={signOut}
						className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-zinc-700 hover:bg-zinc-50"
					>
						<Icon name="logout" className="h-4 w-4 text-zinc-400" />
						Log out
					</button>
				</div>
			)}
		</div>
	);
}

export function Topbar({ onMenuClick }) {
	const pathname = usePathname();
	const { store } = useStore();

	return (
		<header className="sticky top-0 z-20 flex h-16 print:hidden items-center gap-3 border-b border-zinc-200 bg-white/90 px-4 backdrop-blur md:px-8">
			<button
				type="button"
				onClick={onMenuClick}
				aria-label="Open menu"
				className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 md:hidden"
			>
				<Icon name="menu" />
			</button>

			<p className="min-w-0 flex-1 truncate text-sm">
				<span className="text-zinc-400">{store?.name ?? "Store"}</span>
				<span className="mx-2 text-zinc-300">/</span>
				<span className="font-medium text-zinc-900">{titleForPath(pathname)}</span>
			</p>

			{store && (
				<a
					href={`/${store.slug}`}
					target="_blank"
					rel="noreferrer"
					className={buttonClass({ variant: "secondary", size: "md", className: "hidden sm:inline-flex" })}
				>
					<Icon name="eye" className="h-4 w-4" />
					View store
				</a>
			)}
			<AccountMenu />
		</header>
	);
}
