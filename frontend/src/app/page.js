import Link from "next/link";
import { buttonClass } from "@/components/ui";
import { ThemePreview } from "@/features/storefront/themes/ThemePreview";
import { PLATFORM_NAME } from "@/lib/brand";

const FEATURES = [
	{
		title: "Your store, ready today",
		text: "Pick a name and get your own store link. Add products with photos, prices and stock.",
	},
	{
		title: "Themes for beauty brands",
		text: "Six designer themes. Switch any time: your products, pages and menus stay as they are.",
	},
	{
		title: "Pages, menus and banners",
		text: "Write FAQs and policies, build your menu and show offers, all without code.",
	},
];

export default function HomePage() {
	return (
		<div className="min-h-screen bg-white">
			<header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
				<Link href="/" className="flex items-center gap-2 font-semibold text-zinc-900">
					<span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">✦</span>
					{PLATFORM_NAME}
				</Link>
				<nav className="flex items-center gap-2">
					<Link href="/login" className={buttonClass({ variant: "ghost" })}>
						Log in
					</Link>
					<Link href="/signup" className={buttonClass()}>
						Get started
					</Link>
				</nav>
			</header>

			<main>
				<section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-12 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
					<div>
						<span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-200">
							✦ Made for beauty and skincare sellers
						</span>
						<h1 className="mt-6 text-4xl font-semibold leading-[1.1] tracking-tight text-zinc-900 sm:text-5xl">
							Launch a beautiful online store for your beauty brand.
						</h1>
						<p className="mt-5 max-w-lg text-lg text-zinc-600">
							Create your store, add products and take orders, all in one place. No code, no
							designer needed.
						</p>
						<div className="mt-8 flex flex-wrap gap-3">
							<Link href="/signup" className={buttonClass({ size: "lg" })}>
								Create your free store
							</Link>
							<Link href="/login" className={buttonClass({ variant: "secondary", size: "lg" })}>
								I already have a store
							</Link>
						</div>
					</div>

					<div className="relative h-[380px]" aria-hidden="true">
						<div className="absolute inset-0 -z-10 rounded-[2rem] bg-gradient-to-br from-brand-100 via-white to-zinc-100" />
						<div className="absolute left-4 top-10 w-[58%] -rotate-3 overflow-hidden rounded-xl shadow-2xl ring-1 ring-zinc-200">
							<ThemePreview theme={{ key: "blush" }} storeName="Rose Skin" />
						</div>
						<div className="absolute right-4 top-4 w-[52%] rotate-2 overflow-hidden rounded-xl shadow-2xl ring-1 ring-zinc-200">
							<ThemePreview theme={{ key: "luxe" }} storeName="Noir Beauty" />
						</div>
						<div className="absolute bottom-2 left-1/3 w-[46%] rotate-1 overflow-hidden rounded-xl shadow-2xl ring-1 ring-zinc-200">
							<ThemePreview theme={{ key: "botanical" }} storeName="Sage & Co" />
						</div>
					</div>
				</section>

				<section className="border-t border-zinc-100 bg-zinc-50">
					<div className="mx-auto grid max-w-6xl gap-6 px-6 py-16 md:grid-cols-3">
						{FEATURES.map((f) => (
							<div key={f.title} className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
								<p className="font-semibold text-zinc-900">{f.title}</p>
								<p className="mt-2 text-sm text-zinc-600">{f.text}</p>
							</div>
						))}
					</div>
				</section>
			</main>

			<footer className="mx-auto max-w-6xl px-6 py-8 text-xs text-zinc-500">
				© {new Date().getFullYear()} {PLATFORM_NAME}
			</footer>
		</div>
	);
}
