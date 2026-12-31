"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useStore } from "./useStore";
import { useAuth } from "@/features/auth/useAuth";
import { getDashboardSummary } from "./dashboardApi";
import { formatRs } from "@/features/products/productStatus";
import { Alert, Badge, Button, Card, CardHeader, LoadingBlock, cx } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";

function Stat({ label, value, hint, icon }) {
	return (
		<Card className="p-5">
			<div className="flex items-center justify-between">
				<p className="text-sm text-zinc-500">{label}</p>
				<span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
					<Icon name={icon} className="h-4 w-4" />
				</span>
			</div>
			<p className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900">{value}</p>
			{hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
		</Card>
	);
}

function SetupStep({ done, title, text, href, action }) {
	return (
		<li className="flex items-center gap-4 px-5 py-4">
			<span
				className={cx(
					"flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2",
					done ? "border-emerald-500 bg-emerald-500 text-white" : "border-zinc-300 text-transparent",
				)}
			>
				<Icon name="check" className="h-4 w-4" />
			</span>
			<div className="min-w-0 flex-1">
				<p className={cx("text-sm font-medium", done ? "text-zinc-500 line-through" : "text-zinc-900")}>
					{title}
				</p>
				<p className="text-xs text-zinc-500">{text}</p>
			</div>
			{!done && (
				<Button size="sm" variant="secondary" href={href}>
					{action}
				</Button>
			)}
		</li>
	);
}

function AttentionRow({ count, title, href, linkLabel }) {
	return (
		<div className="flex items-center justify-between gap-3 px-5 py-3.5">
			<p className="text-sm text-zinc-700">
				<span className="mr-2 inline-flex min-w-7 justify-center rounded-md bg-zinc-100 px-1.5 py-0.5 text-sm font-semibold text-zinc-900">
					{count}
				</span>
				{title}
			</p>
			<Link href={href} className="shrink-0 text-sm font-medium text-brand-700 hover:underline">
				{linkLabel} →
			</Link>
		</div>
	);
}

export function DashboardHome() {
	// The shell already loaded the store; reuse it instead of fetching again.
	const { store, error: storeError } = useStore();
	const { user } = useAuth();
	const [summary, setSummary] = useState(null);
	const [summaryError, setSummaryError] = useState("");
	const [copied, setCopied] = useState(false);
	const error = storeError || summaryError;

	useEffect(() => {
		let cancelled = false;
		getDashboardSummary()
			.then((data) => {
				if (!cancelled) setSummary(data.summary);
			})
			.catch((err) => {
				if (!cancelled) setSummaryError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	const origin = typeof window !== "undefined" ? window.location.origin : "";
	const storeLink = store && origin ? `${origin}/${store.slug}` : "";

	async function copyLink() {
		if (!storeLink) return;
		await navigator.clipboard.writeText(storeLink);
		setCopied(true);
		setTimeout(() => setCopied(false), 1500);
	}

	if (error) return <Alert tone="error">{error}</Alert>;
	if (!store || !summary) return <LoadingBlock label="Loading your store" />;

	const firstName = user?.name?.split(" ")[0];
	const steps = [
		{
			done: summary.categoriesCount > 0,
			title: "Add a category",
			text: "Group products like Skincare, Makeup, Hair.",
			href: "/dashboard/products/categories",
			action: "Add category",
		},
		{
			done: summary.productsCount > 0,
			title: "Add your first product",
			text: "Photos, price and stock.",
			href: "/dashboard/products/new",
			action: "Add product",
		},
	];
	const setupDone = steps.every((s) => s.done);
	const attention = summary.needsAttention;
	const maxProducts = store.plan.limits.maxProducts; // null = unlimited
	const usedPct =
		maxProducts === null ? 0 : Math.min(100, Math.round((summary.productsCount / Math.max(maxProducts, 1)) * 100));

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
						{firstName ? `Welcome back, ${firstName}` : "Welcome back"}
					</h1>
					<p className="mt-1 text-sm text-zinc-500">Here is how {store.name} is doing today.</p>
				</div>
				<Button href="/dashboard/products/new">
					<Icon name="plus" className="h-4 w-4" />
					Add product
				</Button>
			</div>

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<Stat label="Sales" value={formatRs(summary.revenue)} hint="All orders except cancelled" icon="orders" />
				<Stat
					label="Orders"
					value={summary.ordersCount}
					hint={`${attention.newOrders} new · ${attention.ordersToShip} to ship`}
					icon="orders"
				/>
				<Stat
					label="Products"
					value={summary.productsCount}
					hint={`${summary.activeProductsCount} active`}
					icon="products"
				/>
				<Stat
					label="Categories"
					value={summary.categoriesCount}
					hint={`${summary.lowStockCount} products low on stock`}
					icon="categories"
				/>
			</div>

			<div className="grid gap-6 lg:grid-cols-3">
				<div className="space-y-6 lg:col-span-2">
					{!setupDone && (
						<Card>
							<CardHeader title="Get your store ready" description="A few steps before your first sale." />
							<ul className="divide-y divide-zinc-100">
								{steps.map((s) => (
									<SetupStep key={s.title} {...s} />
								))}
								<SetupStep
									done={false}
									title="Choose a theme"
									text="Pick colors and fonts that match your brand."
									href="/dashboard/storefront/themes"
									action="Browse themes"
								/>
								<SetupStep
									done={false}
									title="Set up your menu and pages"
									text="Link categories, FAQs and policies in your header."
									href="/dashboard/storefront/menus"
									action="Edit menu"
								/>
							</ul>
						</Card>
					)}

					<Card>
						<CardHeader title="Needs attention" />
						<div className="divide-y divide-zinc-100">
							<AttentionRow count={summary.outOfStockCount} title="products out of stock" href="/dashboard/products/inventory?stock=out" linkLabel="Open inventory" />
							<AttentionRow count={summary.lowStockCount} title="products with 5 or fewer left" href="/dashboard/products/inventory?stock=low" linkLabel="Restock" />
							<AttentionRow count={attention.newOrders} title="new orders to accept" href="/dashboard/orders" linkLabel="Review orders" />
							<AttentionRow count={attention.ordersToShip} title="accepted orders to ship" href="/dashboard/orders" linkLabel="Ship orders" />
						</div>
					</Card>
				</div>

				<div className="space-y-6">
					<Card className="p-5">
						<div className="flex items-center justify-between">
							<p className="text-sm font-semibold text-zinc-900">Your store</p>
							<Badge tone="success">● Online</Badge>
						</div>
						<p className="mt-3 break-all rounded-lg bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-700 ring-1 ring-zinc-200">
							{storeLink || "..."}
						</p>
						<div className="mt-3 grid grid-cols-2 gap-2">
							<Button size="sm" variant="secondary" onClick={copyLink} disabled={!storeLink}>
								{copied ? "Copied!" : "Copy link"}
							</Button>
							<Button size="sm" variant="secondary" href={`/${store.slug}`} target="_blank" rel="noreferrer">
								Visit store
							</Button>
						</div>
					</Card>

					<Card className="p-5">
						<div className="flex items-center justify-between gap-2">
							<p className="text-sm font-semibold text-zinc-900">{store.plan.name} plan</p>
							<Link href="/dashboard/billing" className="text-xs font-medium text-brand-700 hover:underline">
								Manage plan
							</Link>
						</div>
						<p className="mt-1 text-xs text-zinc-500">
							{maxProducts === null
								? `${summary.productsCount} products · unlimited`
								: `${summary.productsCount} of ${maxProducts} products used`}
						</p>
						<div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-100">
							<div
								className={cx("h-full rounded-full", usedPct >= 90 ? "bg-amber-500" : "bg-brand-600")}
								style={{ width: `${usedPct}%` }}
							/>
						</div>
					</Card>
				</div>
			</div>
		</div>
	);
}
