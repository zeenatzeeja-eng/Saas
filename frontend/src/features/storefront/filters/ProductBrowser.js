import Link from "next/link";
import { ProductGrid } from "../StorePage";
import { sf } from "../sfClasses";
import { FilterPanel } from "./FilterPanel";
import { pageQuery } from "./filterParams";

// Filters + product grid + pages. Used by "All products" and category pages.
// `query` is the filter query string; on a category page the category is
// part of the address, so it is left out of links.
export function ProductBrowser({ data, slug, basePath, query, lockCategory = false }) {
	const params = pageQuery(query, { dropCategory: lockCategory });
	const linkQuery = params.toString();
	const pages = Math.max(1, Math.ceil(data.total / data.limit));
	const page = data.page;
	const pageHref = (n) => {
		const p = new URLSearchParams(linkQuery);
		if (n > 1) p.set("page", String(n));
		else p.delete("page");
		const qs = p.toString();
		return qs ? `${basePath}?${qs}` : basePath;
	};
	const filtered = linkQuery.replace(/(^|&)(q|sort|page)=[^&]*/g, "") !== "";

	return (
		<FilterPanel
			basePath={basePath}
			query={linkQuery}
			facets={data.facets}
			applied={data.applied}
			total={data.total}
			lockCategory={lockCategory}
		>
			{data.products.length === 0 ? (
				<div className="py-20 text-center">
					<p className={sf.muted}>
						{filtered ? "No products match these filters." : "No products here yet."}
					</p>
					{filtered && (
						<Link href={data.applied.q ? `${basePath}?q=${encodeURIComponent(data.applied.q)}` : basePath} className={`${sf.button} mt-6`}>
							Clear filters
						</Link>
					)}
				</div>
			) : (
				<ProductGrid items={data.products} slug={slug} withSidebar />
			)}

			{pages > 1 && (
				<nav className="mt-12 flex items-center justify-center gap-4 text-sm" aria-label="Pages">
					{page > 1 && <Link href={pageHref(page - 1)} className={sf.link}>← Previous</Link>}
					<span className={sf.muted}>Page {page} of {pages}</span>
					{page < pages && <Link href={pageHref(page + 1)} className={sf.link}>Next →</Link>}
				</nav>
			)}
		</FilterPanel>
	);
}
