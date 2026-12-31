"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/useAuth";
import { cx } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { PLATFORM_NAME } from "@/lib/brand";

const NAV = [
	{ href: "/admin", label: "Overview", icon: "dashboard" },
	{ href: "/admin/stores", label: "Stores", icon: "store" },
	{ href: "/admin/plans", label: "Plans", icon: "layout" },
	{ href: "/admin/payments", label: "Payments", icon: "card" },
];

// Platform owner layout: dark sidebar so it is never confused with a seller dashboard.
export function AdminShell({ children }) {
	const pathname = usePathname();
	const { user, signOut } = useAuth();
	return (
		<div className="min-h-screen bg-zinc-50 md:flex">
			<aside className="flex shrink-0 flex-col bg-zinc-900 text-zinc-300 md:sticky md:top-0 md:h-screen md:w-60">
				<div className="flex items-center gap-2 px-5 py-5 text-white">
					<span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600">✦</span>
					<div>
						<p className="text-sm font-semibold">{PLATFORM_NAME}</p>
						<p className="text-[11px] uppercase tracking-wider text-zinc-400">Super admin</p>
					</div>
				</div>
				<nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col" aria-label="Admin">
					{NAV.map((n) => {
						const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
						return (
							<Link
								key={n.href}
								href={n.href}
								aria-current={active ? "page" : undefined}
								className={cx(
									"flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm",
									active ? "bg-white/10 font-medium text-white" : "hover:bg-white/5 hover:text-white",
								)}
							>
								<Icon name={n.icon} className="h-[18px] w-[18px]" />
								{n.label}
							</Link>
						);
					})}
				</nav>
				<div className="hidden border-t border-white/10 p-4 md:block">
					<p className="truncate text-sm text-white">{user?.name}</p>
					<p className="truncate text-xs text-zinc-400">{user?.email}</p>
					<button
						type="button"
						onClick={signOut}
						className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10 hover:text-white"
					>
						<Icon name="logout" className="h-4 w-4" />
						Log out
					</button>
				</div>
			</aside>
			<main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
				<div className="mx-auto max-w-6xl">{children}</div>
			</main>
		</div>
	);
}
