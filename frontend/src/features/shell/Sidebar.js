"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/features/store/useStore";
import { cx } from "@/components/ui";
import { NAV_GROUPS } from "./navItems";
import { Icon } from "./Icons";

// /dashboard is active only on itself; other sections also on their inner pages.
function isActive(pathname, href) {
	if (href === "/dashboard") return pathname === href;
	return pathname === href || pathname.startsWith(`${href}/`);
}

function StoreBadge({ store }) {
	const initial = (store?.name ?? "S").charAt(0).toUpperCase();
	return (
		<div className="flex items-center gap-3 px-4 py-4">
			<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-semibold text-white shadow-sm">
				{initial}
			</div>
			<div className="min-w-0">
				<p className="truncate text-sm font-semibold text-zinc-900">
					{store?.name ?? "Your store"}
				</p>
				<p className="truncate text-xs text-zinc-500">
					{store ? `${store.plan.name} plan` : "Loading..."}
				</p>
			</div>
		</div>
	);
}

export function Sidebar({ onNavigate }) {
	const pathname = usePathname();
	const { store } = useStore();

	return (
		<div className="flex h-full flex-col bg-zinc-50/80">
			<StoreBadge store={store} />

			<nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Main">
				{NAV_GROUPS.map((group, gi) => (
					<div key={group.heading ?? gi} className="space-y-0.5">
						{group.heading && (
							<p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
								{group.heading}
							</p>
						)}
						{group.items.map((item) => {
							const active = isActive(pathname, item.href);
							return (
								<div key={item.href}>
									<Link
										href={item.children ? item.children[0].href : item.href}
										onClick={onNavigate}
										aria-current={active ? "page" : undefined}
										className={cx(
											"flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
											active
												? "bg-white font-medium text-zinc-900 shadow-sm ring-1 ring-zinc-200"
												: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
										)}
									>
										<Icon
											name={item.icon}
											className={cx("h-[18px] w-[18px]", active ? "text-brand-600" : "text-zinc-400")}
										/>
										{item.label}
									</Link>

									{item.children && active && (
										<div className="my-1 ml-[22px] space-y-0.5 border-l border-zinc-200 pl-3">
											{item.children.map((child) => {
												const childActive = pathname === child.href;
												return (
													<Link
														key={child.href}
														href={child.href}
														onClick={onNavigate}
														aria-current={childActive ? "page" : undefined}
														className={cx(
															"block rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
															childActive
																? "bg-brand-50 font-medium text-brand-700"
																: "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
														)}
													>
														{child.label}
													</Link>
												);
											})}
										</div>
									)}
								</div>
							);
						})}
					</div>
				))}
			</nav>

			{store && (
				<div className="border-t border-zinc-200 p-3">
					<a
						href={`/${store.slug}`}
						target="_blank"
						rel="noreferrer"
						className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
					>
						<span className="flex items-center gap-3">
							<Icon name="store" className="h-[18px] w-[18px] text-zinc-400" />
							Online store
						</span>
						<Icon name="external" className="h-4 w-4 text-zinc-400" />
					</a>
					<p className="mt-2 px-3 text-xs text-zinc-500">
						{store.plan.limits.maxProducts === null
							? "Unlimited products on your plan"
							: `Up to ${store.plan.limits.maxProducts} products on your plan`}
					</p>
				</div>
			)}
		</div>
	);
}
