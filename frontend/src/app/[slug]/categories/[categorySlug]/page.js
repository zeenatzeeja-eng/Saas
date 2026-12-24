import Link from "next/link";
import { notFound } from "next/navigation";
import { optimizeImage, searchPublicProducts } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { sf } from "@/features/storefront/sfClasses";
import { ProductBrowser } from "@/features/storefront/filters/ProductBrowser";
import { filterQuery } from "@/features/storefront/filters/filterParams";

export async function generateMetadata({ params, searchParams }) {
	const { slug, categorySlug } = await params;
	const data = await searchPublicProducts(slug, filterQuery(await searchParams, { category: categorySlug }));
	return data ? { title: `${data.category.name} | ${data.store.name}` } : {};
}

// One category (with its subcategories) plus the same filters as "All products".
export default async function CategoryView({ params, searchParams }) {
	const { slug, categorySlug } = await params;
	const query = filterQuery(await searchParams, { category: categorySlug });
	const data = await searchPublicProducts(slug, query);
	if (!data) notFound();

	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-10`}>
				<nav className={`text-xs ${sf.muted}`}>
					<Link href={`/${slug}`} className={sf.link}>Home</Link>
					<span className="mx-2">/</span>
					<Link href={`/${slug}/products`} className={sf.link}>All products</Link>
					<span className="mx-2">/</span>
					<span>{data.category.name}</span>
				</nav>

				<div className="mt-6 flex items-center gap-5">
					{data.category.image && (
						// eslint-disable-next-line @next/next/no-img-element
						<img src={optimizeImage(data.category.image, 200)} alt="" className="h-16 w-16 rounded-full object-cover" />
					)}
					<h1 className={`${sf.heading} text-3xl font-semibold sm:text-4xl`}>{data.category.name}</h1>
				</div>

				<div className="mt-8">
					<ProductBrowser
						data={data}
						slug={slug}
						basePath={`/${slug}/categories/${categorySlug}`}
						query={query}
						lockCategory
					/>
				</div>
			</main>
		</StoreShell>
	);
}
