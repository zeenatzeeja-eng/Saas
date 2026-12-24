import { notFound } from "next/navigation";
import { searchPublicProducts } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { sf } from "@/features/storefront/sfClasses";
import { ProductBrowser } from "@/features/storefront/filters/ProductBrowser";
import { filterQuery } from "@/features/storefront/filters/filterParams";

export async function generateMetadata({ params, searchParams }) {
	const { slug } = await params;
	const data = await searchPublicProducts(slug, filterQuery(await searchParams));
	if (!data) return {};
	const q = data.applied.q;
	return { title: `${q ? `“${q}”` : "All products"} | ${data.store.name}` };
}

// All products with search, filters, sort and pages. The URL holds every choice.
export default async function ProductsPage({ params, searchParams }) {
	const { slug } = await params;
	const query = filterQuery(await searchParams);
	const data = await searchPublicProducts(slug, query);
	if (!data) notFound();
	const q = data.applied.q;

	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-10`}>
				<div className="flex flex-wrap items-end justify-between gap-4">
					<h1 className={`${sf.heading} text-3xl font-semibold sm:text-4xl`}>
						{q ? `Results for “${q}”` : "All products"}
					</h1>
					{/* A new search starts fresh, without the old filters. */}
					<form action={`/${slug}/products`} role="search" className="flex w-full gap-2 sm:w-auto">
						<input
							name="q"
							defaultValue={q}
							placeholder="Search products..."
							aria-label="Search products"
							className="h-11 w-full rounded-[var(--sf-btn-radius)] border border-[var(--sf-border)] bg-[var(--sf-bg)] px-4 text-sm outline-none focus:border-[var(--sf-primary)] sm:w-72"
						/>
						<button type="submit" className={sf.button}>Search</button>
					</form>
				</div>

				<div className="mt-8">
					<ProductBrowser data={data} slug={slug} basePath={`/${slug}/products`} query={query} />
				</div>
			</main>
		</StoreShell>
	);
}
