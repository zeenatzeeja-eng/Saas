"use client";

import { useState } from "react";
import { StoreProvider } from "@/features/store/StoreProvider";
import { useStore } from "@/features/store/useStore";
import { useAuth } from "@/features/auth/useAuth";
import { Button } from "@/components/ui";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { Icon } from "./Icons";

// Shown instead of the whole dashboard while the store is suspended.
function SuspendedScreen() {
	const { store } = useStore();
	const { signOut } = useAuth();
	return (
		<main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
			<div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
				<div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
					<Icon name="lock" />
				</div>
				<h1 className="text-lg font-semibold text-zinc-900">Your store is suspended</h1>
				<p className="mt-2 text-sm text-zinc-500">
					<span className="font-medium text-zinc-700">{store.name}</span> is not
					visible to customers and the dashboard is locked. Please contact support
					to reactivate it.
				</p>
				<Button variant="secondary" className="mt-6" onClick={signOut}>
					Log out
				</Button>
			</div>
		</main>
	);
}

function ShellLayout({ children }) {
	const { store } = useStore();
	const [menuOpen, setMenuOpen] = useState(false);

	if (store?.status === "suspended") return <SuspendedScreen />;

	return (
		<div className="min-h-screen bg-zinc-50 md:flex print:bg-white">
			{/* Large screens: sidebar always visible. */}
			<aside className="hidden w-64 shrink-0 border-r border-zinc-200 md:block print:!hidden">
				<div className="sticky top-0 h-screen">
					<Sidebar />
				</div>
			</aside>

			{/* Small screens: drawer opened from the menu button. */}
			{menuOpen && (
				<div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
					<button
						type="button"
						aria-label="Close menu"
						onClick={() => setMenuOpen(false)}
						className="absolute inset-0 bg-zinc-900/50"
					/>
					<aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-xl">
						<Sidebar onNavigate={() => setMenuOpen(false)} />
					</aside>
				</div>
			)}

			<div className="flex min-w-0 flex-1 flex-col">
				<Topbar onMenuClick={() => setMenuOpen(true)} />
				<main className="flex-1 px-4 py-6 md:px-8 md:py-8 print:p-0">
					<div className="mx-auto max-w-6xl">{children}</div>
				</main>
			</div>
		</div>
	);
}

export function SellerShell({ children }) {
	return (
		<StoreProvider>
			<ShellLayout>{children}</ShellLayout>
		</StoreProvider>
	);
}
