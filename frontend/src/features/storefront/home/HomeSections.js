import Link from "next/link";
import { optimizeImage, ProductGrid, ProductSlider } from "../productCards";
import { sf } from "../sfClasses";
import { formatPrice } from "../format";
import { Countdown } from "./Countdown";
import { HeroSlider } from "./HeroSlider";
import { ProductTabs } from "./ProductTabs";

// Home page sections. Each one reads only the theme's CSS variables, so every
// section looks right under every theme. Works on the server and in the
// dashboard's live preview.

function SectionTitle({ children, action, center }) {
	if (!children && !action) return null;
	return (
		<div className={`mb-6 flex gap-4 ${center ? "flex-col items-center text-center" : "items-end justify-between"}`}>
			{children && <h2 className={`${sf.heading} text-2xl font-semibold sm:text-3xl`}>{children}</h2>}
			{action}
		</div>
	);
}

const ViewAll = ({ href }) => (
	<Link href={href} className="shrink-0 text-sm font-medium underline underline-offset-4">
		View all
	</Link>
);

const Arrow = () => (
	<svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
		<path d="M4 12h16M14 6l6 6-6 6" />
	</svg>
);

const CAT_COLS = {
	2: "md:grid-cols-2",
	3: "md:grid-cols-3",
	4: "md:grid-cols-4",
	5: "md:grid-cols-5",
	6: "md:grid-cols-6",
};

function CategoryImage({ c, className = "" }) {
	return c.image ? (
		// eslint-disable-next-line @next/next/no-img-element
		<img src={optimizeImage(c.image, 600)} alt="" loading="lazy" className={`h-full w-full object-cover transition duration-500 group-hover:scale-105 ${className}`} />
	) : (
		<div className={`${sf.heading} flex h-full items-center justify-center text-4xl ${sf.muted}`}>{c.name.charAt(0).toUpperCase()}</div>
	);
}

function CategoryItems({ items, slug, style, columns }) {
	const grid = `grid gap-4 sm:gap-6 ${style === "circles" ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-2"} ${CAT_COLS[columns] ?? CAT_COLS[4]}`;
	return (
		<div className={grid}>
			{items.map((c) => {
				const href = `/${slug}/categories/${c.slug}`;
				if (style === "circles") {
					return (
						<Link key={c.id} href={href} className="group flex flex-col items-center gap-3 text-center">
							<div className="aspect-square w-full max-w-36 overflow-hidden rounded-full border border-[var(--sf-border)] bg-[var(--sf-surface)]">
								<CategoryImage c={c} />
							</div>
							<span className="text-sm font-medium">{c.name}</span>
						</Link>
					);
				}
				if (style === "tiles") {
					return (
						<Link key={c.id} href={href} className="group relative block aspect-[4/5] overflow-hidden rounded-[var(--sf-radius)] bg-[var(--sf-surface)]">
							<CategoryImage c={c} />
							<div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-linear-to-t from-black/70 to-transparent p-4 pt-12 text-white">
								<span className={`${sf.heading} text-lg font-semibold`}>{c.name}</span>
								<Arrow />
							</div>
						</Link>
					);
				}
				return (
					<Link
						key={c.id}
						href={href}
						aria-label={`Shop ${c.name}`}
						className="group flex flex-col overflow-hidden rounded-[var(--sf-radius)] border border-[var(--sf-border)] bg-[var(--sf-bg)] transition-shadow duration-300 hover:shadow-lg"
					>
						<div className="aspect-[4/3] overflow-hidden bg-[var(--sf-surface)]">
							<CategoryImage c={c} />
						</div>
						<div className="flex items-center justify-between gap-3 bg-[color-mix(in_srgb,var(--sf-text)_5%,var(--sf-bg))] px-4 py-4 sm:px-5">
							<span className="min-w-0 truncate text-base font-semibold">{c.name}</span>
							<Arrow />
						</div>
					</Link>
				);
			})}
		</div>
	);
}

// Simple line icons for trust badges.
const BADGE_PATHS = {
	cod: "M3 7h18v10H3zM7 12h.01M17 12h.01M12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
	returns: "M4 9h11a5 5 0 010 10H9M4 9l4-4M4 9l4 4",
	original: "M12 3l2.4 2.1 3.2-.3.7 3.1 2.7 1.7-1.3 2.9 1.3 2.9-2.7 1.7-.7 3.1-3.2-.3L12 21l-2.4-2.1-3.2.3-.7-3.1-2.7-1.7L4.3 12 3 9.1l2.7-1.7.7-3.1 3.2.3zM8.5 12l2.5 2.5 4.5-5",
	delivery: "M3 6h11v9H3zM14 9h4l3 3v3h-7M7.5 18.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17.5 18.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z",
	support: "M4 13v-1a8 8 0 0116 0v1M4 13h3v5H5a1 1 0 01-1-1v-4zM20 13h-3v5h2a1 1 0 001-1v-4zM17 18c0 1.5-2 2.5-5 2.5",
	secure: "M6 10V8a6 6 0 0112 0v2M5 10h14v10H5zM12 14v2",
	gift: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-3-5-3-5-1s3 1 5 1zm0 0c2-3 5-3 5-1s-3 1-5 1z",
	leaf: "M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7",
};

export function BadgeIcon({ icon, className = "h-7 w-7" }) {
	return (
		<svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
			<path d={BADGE_PATHS[icon] ?? BADGE_PATHS.original} />
		</svg>
	);
}

function ButtonLink({ s, className = "" }) {
	if (!s.buttonLabel || !s.link) return null;
	return (
		<Link href={s.link} className={`${sf.button} ${className}`}>
			{s.buttonLabel}
		</Link>
	);
}

// Splits plain text into paragraphs on blank lines.
const paragraphs = (text) =>
	String(text ?? "")
		.split(/\n\s*\n/)
		.map((p) => p.trim())
		.filter(Boolean);

const PROMO_HEIGHT = { small: "h-48 sm:h-56", medium: "h-64 sm:h-80", large: "h-80 sm:h-[28rem]" };

function Stars({ rating }) {
	return (
		<div className="flex gap-0.5 text-[var(--sf-primary)]" aria-label={`${rating} out of 5 stars`}>
			{[1, 2, 3, 4, 5].map((n) => (
				<svg key={n} viewBox="0 0 24 24" className="h-4 w-4" fill={n <= rating ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
					<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9z" />
				</svg>
			))}
		</div>
	);
}

const postDate = (d) => (d ? new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" }) : "");

function Section({ section, slug }) {
	const s = section.settings;

	switch (section.type) {
		case "hero":
			return <HeroSlider banners={section.banners} settings={s} />;

		case "category_grid":
			return (
				<section className={`${sf.container} space-y-16`}>
					<div>
						<SectionTitle>{s.title}</SectionTitle>
						<CategoryItems items={section.categories} slug={slug} style={s.style} columns={s.columns} />
					</div>
					{s.showProducts &&
						section.categories
							.filter((c) => c.products?.length > 0)
							.map((c) => (
								<div key={c.id}>
									<SectionTitle action={<ViewAll href={`/${slug}/categories/${c.slug}`} />}>{c.name}</SectionTitle>
									<ProductGrid items={c.products} slug={slug} />
								</div>
							))}
				</section>
			);

		case "product_collection":
			return (
				<section className={sf.container}>
					<SectionTitle action={s.showViewAll ? <ViewAll href={section.viewAllHref} /> : null}>{s.title}</SectionTitle>
					{s.layout === "slider" ? (
						<ProductSlider items={section.products} slug={slug} columns={s.columns} />
					) : (
						<ProductGrid items={section.products} slug={slug} columns={s.columns} />
					)}
				</section>
			);

		case "trust_badges":
			return (
				<section className={sf.container}>
					<SectionTitle center>{s.title}</SectionTitle>
					<div className={`grid grid-cols-2 gap-px overflow-hidden rounded-[var(--sf-radius)] border border-[var(--sf-border)] bg-[var(--sf-border)] ${s.items.length >= 4 ? "md:grid-cols-4" : s.items.length === 3 ? "md:grid-cols-3" : ""}`}>
						{s.items.map((b, i) => (
							<div key={i} className="flex flex-col items-center gap-2 bg-[var(--sf-bg)] px-4 py-7 text-center">
								<span className="text-[var(--sf-primary)]">
									<BadgeIcon icon={b.icon} />
								</span>
								<p className="text-sm font-semibold">{b.title}</p>
								{b.text && <p className={`text-xs ${sf.muted}`}>{b.text}</p>}
							</div>
						))}
					</div>
				</section>
			);

		case "image_text":
			return (
				<section className={sf.container}>
					<div className={`grid items-center gap-8 overflow-hidden rounded-[var(--sf-radius)] bg-[var(--sf-surface)] md:grid-cols-2 ${s.image ? "" : "md:grid-cols-1"}`}>
						{s.image && (
							<div className={`aspect-[4/3] h-full w-full overflow-hidden ${s.imagePosition === "right" ? "md:order-2" : ""}`}>
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img src={optimizeImage(s.image, 1200)} alt="" loading="lazy" className="h-full w-full object-cover" />
							</div>
						)}
						<div className="p-6 sm:p-10">
							{s.title && <h2 className={`${sf.heading} text-2xl font-semibold sm:text-3xl`}>{s.title}</h2>}
							{paragraphs(s.text).map((p, i) => (
								<p key={i} className={`mt-4 leading-relaxed ${sf.muted}`}>
									{p}
								</p>
							))}
							<ButtonLink s={s} className="mt-6" />
						</div>
					</div>
				</section>
			);

		case "rich_text":
			return (
				<section className={`${sf.container} ${s.align === "center" ? "text-center" : ""}`}>
					<div className={`max-w-2xl ${s.align === "center" ? "mx-auto" : ""}`}>
						{s.title && <h2 className={`${sf.heading} text-2xl font-semibold sm:text-3xl`}>{s.title}</h2>}
						{paragraphs(s.text).map((p, i) => (
							<p key={i} className={`mt-4 leading-relaxed ${sf.muted}`}>
								{p}
							</p>
						))}
						<ButtonLink s={s} className="mt-6" />
					</div>
				</section>
			);

		case "product_tabs":
			return <ProductTabs title={s.title} tabs={section.tabs} slug={slug} columns={s.columns} />;

		case "promo_banners":
			return (
				<section className={sf.container}>
					<div className={`grid gap-4 sm:gap-6 ${s.items.length === 3 ? "md:grid-cols-3" : s.items.length === 2 ? "sm:grid-cols-2" : ""}`}>
						{s.items.map((b, i) => {
							const inner = (
								<>
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img src={optimizeImage(b.image, s.items.length === 1 ? 1600 : 900)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
									{(b.title || b.text || b.buttonLabel) && (
										<div className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-black/65 via-black/15 to-transparent p-6 text-white sm:p-8">
											{b.title && <h3 className={`${sf.heading} text-xl font-semibold sm:text-2xl`}>{b.title}</h3>}
											{b.text && <p className="mt-1 text-sm opacity-90">{b.text}</p>}
											{b.buttonLabel && b.link && <span className="mt-4 inline-flex w-fit items-center gap-1 border-b border-white pb-0.5 text-sm font-medium">{b.buttonLabel} →</span>}
										</div>
									)}
								</>
							);
							const box = `group relative block overflow-hidden rounded-[var(--sf-radius)] bg-[var(--sf-surface)] ${PROMO_HEIGHT[s.height] ?? PROMO_HEIGHT.medium}`;
							return b.link ? (
								<Link key={i} href={b.link} className={box} aria-label={b.title || b.buttonLabel || "Promotion"}>
									{inner}
								</Link>
							) : (
								<div key={i} className={box}>
									{inner}
								</div>
							);
						})}
					</div>
				</section>
			);

		case "countdown":
			return <Countdown s={s} />;

		case "featured_product": {
			const p = section.product;
			const onSale = p.comparePrice && p.comparePrice > p.price;
			const href = `/${slug}/products/${p.id}`;
			return (
				<section className={sf.container}>
					<div className="grid items-center gap-8 md:grid-cols-2 md:gap-12">
						<Link href={href} className={`block aspect-[4/5] overflow-hidden rounded-[var(--sf-radius)] bg-[var(--sf-surface)] ${s.imagePosition === "right" ? "md:order-2" : ""}`}>
							{p.image ? (
								// eslint-disable-next-line @next/next/no-img-element
								<img src={optimizeImage(p.image, 1000)} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
							) : (
								<div className={`flex h-full items-center justify-center ${sf.muted}`}>No image</div>
							)}
						</Link>
						<div>
							{s.title && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--sf-primary)]">{s.title}</p>}
							<h2 className={`${sf.heading} mt-2 text-3xl font-semibold sm:text-4xl`}>{p.name}</h2>
							<p className="mt-4 text-xl">
								<span className="font-semibold">{formatPrice(p.price)}</span>
								{onSale && <span className={`ml-3 text-base line-through ${sf.muted}`}>{formatPrice(p.comparePrice)}</span>}
							</p>
							{paragraphs(s.text).map((t, i) => (
								<p key={i} className={`mt-4 leading-relaxed ${sf.muted}`}>
									{t}
								</p>
							))}
							{!p.inStock && <p className={`mt-4 text-sm ${sf.muted}`}>Out of stock</p>}
							<Link href={href} className={`${sf.button} mt-7`}>
								{s.buttonLabel || "Shop now"}
							</Link>
						</div>
					</div>
				</section>
			);
		}

		case "testimonials":
			return (
				<section className={sf.container}>
					<SectionTitle center>{s.title}</SectionTitle>
					<div className={`grid gap-4 sm:gap-6 ${s.items.length >= 3 ? "md:grid-cols-3" : s.items.length === 2 ? "md:grid-cols-2" : "mx-auto max-w-xl"}`}>
						{s.items.map((r, i) => (
							<figure key={i} className="sf-card flex flex-col rounded-[var(--sf-radius)] bg-[var(--sf-surface)] p-6">
								<Stars rating={r.rating} />
								<blockquote className="mt-4 flex-1 leading-relaxed">“{r.text}”</blockquote>
								<figcaption className="mt-5 text-sm">
									<span className="font-semibold">{r.name}</span>
									{r.location && <span className={sf.muted}> · {r.location}</span>}
								</figcaption>
							</figure>
						))}
					</div>
				</section>
			);

		case "faq":
			return (
				<section className={sf.container}>
					<div className="mx-auto max-w-3xl">
						<SectionTitle center>{s.title}</SectionTitle>
						<div className="divide-y divide-[var(--sf-border)] border-y border-[var(--sf-border)]">
							{s.items.map((q, i) => (
								<details key={i} className="group py-1">
									<summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
										{q.question}
										<span className="text-xl leading-none transition-transform group-open:rotate-45" aria-hidden="true">
											+
										</span>
									</summary>
									<div className={`pb-5 leading-relaxed ${sf.muted}`}>
										{paragraphs(q.answer).map((t, j) => (
											<p key={j} className={j ? "mt-3" : ""}>
												{t}
											</p>
										))}
									</div>
								</details>
							))}
						</div>
					</div>
				</section>
			);

		case "video":
			return (
				<section className={sf.container}>
					<div className="mx-auto max-w-4xl">
						<SectionTitle center>{s.title}</SectionTitle>
						<div className="aspect-video overflow-hidden rounded-[var(--sf-radius)] bg-black">
							<iframe
								src={section.embedUrl}
								title={s.title || "Video"}
								loading="lazy"
								allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
								allowFullScreen
								referrerPolicy="strict-origin-when-cross-origin"
								className="h-full w-full"
							/>
						</div>
						{s.text && <p className={`mt-4 text-center ${sf.muted}`}>{s.text}</p>}
					</div>
				</section>
			);

		case "blog_posts":
			return (
				<section className={sf.container}>
					<SectionTitle action={<ViewAll href={`/${slug}/blog`} />}>{s.title}</SectionTitle>
					<div className={`grid gap-6 sm:grid-cols-2 ${section.posts.length >= 3 ? "lg:grid-cols-3" : ""}`}>
						{section.posts.map((p) => (
							<Link key={p.id} href={`/${slug}/blog/${p.slug}`} className="sf-card group block">
								<div className="aspect-[16/10] overflow-hidden rounded-[var(--sf-radius)] bg-[var(--sf-surface)]">
									{p.coverImage ? (
										// eslint-disable-next-line @next/next/no-img-element
										<img src={optimizeImage(p.coverImage, 800)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
									) : (
										<div className={`${sf.heading} flex h-full items-center justify-center text-4xl ${sf.muted}`}>{p.title.charAt(0)}</div>
									)}
								</div>
								<div className="pt-4">
									<p className={`text-xs ${sf.muted}`}>{postDate(p.publishedAt)}</p>
									<h3 className={`${sf.heading} mt-1 text-lg font-semibold group-hover:underline`}>{p.title}</h3>
									{p.excerpt && <p className={`mt-2 line-clamp-2 text-sm ${sf.muted}`}>{p.excerpt}</p>}
								</div>
							</Link>
						))}
					</div>
				</section>
			);

		default:
			return null;
	}
}

// All home sections in order. data-section-id lets the editor scroll the
// preview to the section being edited.
export function HomeSections({ sections, slug }) {
	if (!sections?.length) {
		return <p className={`${sf.container} py-24 text-center ${sf.muted}`}>This store is getting ready. Please check back soon.</p>;
	}
	return (
		<main className="space-y-16 pb-4">
			{sections.map((section) => (
				<div key={section.id} data-section-id={section.id} className="scroll-mt-4">
					<Section section={section} slug={slug} />
				</div>
			))}
		</main>
	);
}
