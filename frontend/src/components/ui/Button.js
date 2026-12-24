import Link from "next/link";
import { cx } from "./cx";

const BASE =
	"inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors " +
	"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 " +
	"disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap";

const VARIANTS = {
	primary: "bg-brand-600 text-white shadow-sm hover:bg-brand-700",
	secondary:
		"border border-zinc-300 bg-white text-zinc-800 shadow-sm hover:bg-zinc-50",
	ghost: "text-zinc-700 hover:bg-zinc-100",
	danger: "bg-red-600 text-white shadow-sm hover:bg-red-700",
	"danger-outline": "border border-red-200 bg-white text-red-600 hover:bg-red-50",
};

const SIZES = {
	sm: "h-8 px-3 text-xs",
	md: "h-9 px-4 text-sm",
	lg: "h-11 px-5 text-sm",
	icon: "h-8 w-8 text-sm",
};

export function buttonClass({ variant = "primary", size = "md", className } = {}) {
	return cx(BASE, VARIANTS[variant], SIZES[size], className);
}

// <Button href="/x"> renders a link styled as a button.
export function Button({
	variant = "primary",
	size = "md",
	className,
	href,
	type = "button",
	loading = false,
	disabled = false,
	children,
	...props
}) {
	const classes = buttonClass({ variant, size, className });
	if (href) {
		return (
			<Link href={href} className={classes} {...props}>
				{children}
			</Link>
		);
	}
	return (
		<button
			type={type}
			className={classes}
			disabled={loading || disabled}
			{...props}
		>
			{loading && <Spinner />}
			{children}
		</button>
	);
}

export function Spinner({ className = "h-4 w-4" }) {
	return (
		<svg
			className={cx("animate-spin", className)}
			viewBox="0 0 24 24"
			fill="none"
			aria-hidden="true"
		>
			<circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
			<path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
		</svg>
	);
}
