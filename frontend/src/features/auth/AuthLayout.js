import Link from "next/link";
import { PLATFORM_NAME } from "@/lib/brand";

const POINTS = [
	"Your own online store in minutes",
	"Products, categories and stock in one place",
	"Beautiful themes made for beauty brands",
];

// Two-column screen for login, signup and onboarding: brand panel + form.
export function AuthLayout({ title, subtitle, children, footer }) {
	return (
		<main className="grid min-h-screen bg-white lg:grid-cols-2">
			<section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
				<div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
				<div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-brand-400/30 blur-3xl" aria-hidden="true" />
				<Link href="/" className="relative flex items-center gap-2 text-lg font-semibold">
					<span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/30">✦</span>
					{PLATFORM_NAME}
				</Link>
				<div className="relative">
					<h2 className="max-w-md text-4xl font-semibold leading-tight tracking-tight">
						Launch your beauty and skincare store.
					</h2>
					<ul className="mt-8 space-y-3 text-brand-50">
						{POINTS.map((p) => (
							<li key={p} className="flex items-center gap-3 text-sm">
								<span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-xs">✓</span>
								{p}
							</li>
						))}
					</ul>
				</div>
				<p className="relative text-xs text-brand-100/80">Made for sellers in Pakistan · Prices in Rs</p>
			</section>

			<section className="flex items-center justify-center px-6 py-12">
				<div className="w-full max-w-sm">
					<Link href="/" className="mb-10 flex items-center gap-2 font-semibold text-zinc-900 lg:hidden">
						<span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">✦</span>
						{PLATFORM_NAME}
					</Link>
					<h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h1>
					{subtitle && <p className="mt-1.5 text-sm text-zinc-500">{subtitle}</p>}
					<div className="mt-8">{children}</div>
					{footer && <div className="mt-6 text-center text-sm text-zinc-500">{footer}</div>}
				</div>
			</section>
		</main>
	);
}
