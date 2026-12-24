import Link from "next/link";
import { sf } from "./sfClasses";
import { formatPrice } from "./format";

// Cloudinary URLs get a width limit and automatic format and quality.
// Other URLs are returned unchanged.
export function optimizeImage(url, width = 1280) {
	if (!url || !url.includes("res.cloudinary.com")) return url;
	return url.replace("/upload/", `/upload/c_limit,w_${width},f_auto,q_auto/`);
}

// One product card with a fixed 4:5 image frame.
export function ProductCard({ p, slug }) {
	const onSale = p.comparePrice && p.comparePrice > p.price;
	return (
		<Link href={`/${slug}/products/${p.id}`} className="sf-card group block">
			<div className={`relative aspect-[4/5] ${sf.frame}`}>
				{p.image ? (
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={optimizeImage(p.image, 600)}
						alt={p.name}
						loading="lazy"
						className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
					/>
				) : (
					<div className={`flex h-full items-center justify-center text-sm ${sf.muted}`}>No image</div>
				)}
				{!p.inStock ? (
					<span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-zinc-900">
						Sold out
					</span>
				) : (
					onSale && (
						<span className="absolute left-3 top-3 rounded-full bg-[var(--sf-primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--sf-on-primary)]">
							Sale
						</span>
					)
				)}
			</div>
			<p className="mt-3 line-clamp-2 text-sm">{p.name}</p>
			<p className="mt-1 text-sm">
				<span className="font-semibold">{formatPrice(p.price)}</span>
				{onSale && <span className={`ml-2 line-through ${sf.muted}`}>{formatPrice(p.comparePrice)}</span>}
			</p>
		</Link>
	);
}

// Columns on wide screens; phones always show 2.
const COLS = { 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-4", 5: "md:grid-cols-5" };

// `withSidebar`: 3 per row on wide screens, because filters take the left side.
export function ProductGrid({ items, slug, withSidebar = false, columns }) {
	const cols = COLS[columns ?? (withSidebar ? 3 : 4)] ?? COLS[4];
	return (
		<div className={`grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 ${cols}`}>
			{items.map((p) => (
				<ProductCard key={p.id} p={p} slug={slug} />
			))}
		</div>
	);
}

// Sideways-scrolling row (swipe on phones). Pure CSS, no script.
const SLIDE_WIDTH = { 2: "md:w-[calc(50%-12px)]", 3: "md:w-[calc(33.333%-16px)]", 4: "md:w-[calc(25%-18px)]", 5: "md:w-[calc(20%-19.2px)]" };

export function ProductSlider({ items, slug, columns = 4 }) {
	return (
		<div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 sm:scroll-px-6 [scrollbar-width:thin] sm:-mx-6 sm:gap-6 sm:px-6">
			{items.map((p) => (
				<div key={p.id} className={`w-[46%] shrink-0 snap-start sm:w-[30%] ${SLIDE_WIDTH[columns] ?? SLIDE_WIDTH[4]}`}>
					<ProductCard p={p} slug={slug} />
				</div>
			))}
		</div>
	);
}
