import { Children } from "react";
import Link from "next/link";
import { cx } from "./cx";

export function Card({ className, children, ...props }) {
	return (
		<div
			className={cx("rounded-xl border border-zinc-200 bg-white shadow-sm", className)}
			{...props}
		>
			{children}
		</div>
	);
}

export function CardHeader({ title, description, actions, className }) {
	return (
		<div
			className={cx(
				"flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 px-5 py-4",
				className,
			)}
		>
			<div className="min-w-0">
				<h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
				{description && <p className="mt-0.5 text-xs text-zinc-500">{description}</p>}
			</div>
			{actions && <div className="flex shrink-0 gap-2">{actions}</div>}
		</div>
	);
}

// Top of every dashboard screen: optional back link, title, description, actions.
export function PageHeader({ title, description, actions, back }) {
	return (
		<div className="mb-6 space-y-2">
			{back && (
				<Link
					href={back.href}
					className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-800"
				>
					← {back.label}
				</Link>
			)}
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div className="min-w-0">
					<h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h1>
					{description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
				</div>
				{actions && <div className="flex flex-wrap gap-2">{actions}</div>}
			</div>
		</div>
	);
}

const BADGE_TONES = {
	neutral: "bg-zinc-100 text-zinc-700 ring-zinc-200",
	success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
	warning: "bg-amber-50 text-amber-700 ring-amber-200",
	danger: "bg-red-50 text-red-700 ring-red-200",
	brand: "bg-brand-50 text-brand-700 ring-brand-200",
	info: "bg-sky-50 text-sky-700 ring-sky-200",
};

export function Badge({ tone = "neutral", className, children }) {
	return (
		<span
			className={cx(
				"inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
				BADGE_TONES[tone],
				className,
			)}
		>
			{children}
		</span>
	);
}

const ALERT_TONES = {
	success: "border-emerald-200 bg-emerald-50 text-emerald-800",
	error: "border-red-200 bg-red-50 text-red-800",
	info: "border-sky-200 bg-sky-50 text-sky-800",
	warning: "border-amber-200 bg-amber-50 text-amber-800",
};

// Success/info use role=status, errors use role=alert so screen readers announce them.
export function Alert({ tone = "info", children, onDismiss, className }) {
	// Hide when there is nothing to say (empty string, false, or only empty parts).
	if (Children.toArray(children).filter((c) => c !== "").length === 0) return null;
	return (
		<div
			role={tone === "error" ? "alert" : "status"}
			className={cx(
				"flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm",
				ALERT_TONES[tone],
				className,
			)}
		>
			<div>{children}</div>
			{onDismiss && (
				<button
					type="button"
					onClick={onDismiss}
					aria-label="Dismiss"
					className="text-current opacity-60 hover:opacity-100"
				>
					×
				</button>
			)}
		</div>
	);
}

export function EmptyState({ icon, title, description, action }) {
	return (
		<div className="flex flex-col items-center justify-center px-6 py-14 text-center">
			{icon && (
				<div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
					{icon}
				</div>
			)}
			<p className="text-sm font-semibold text-zinc-900">{title}</p>
			{description && <p className="mt-1 max-w-sm text-sm text-zinc-500">{description}</p>}
			{action && <div className="mt-5">{action}</div>}
		</div>
	);
}

export function LoadingBlock({ label = "Loading..." }) {
	return (
		<div className="space-y-3" aria-busy="true" aria-label={label}>
			<div className="h-10 animate-pulse rounded-lg bg-zinc-100" />
			<div className="h-24 animate-pulse rounded-lg bg-zinc-100" />
			<div className="h-24 animate-pulse rounded-lg bg-zinc-100" />
		</div>
	);
}
