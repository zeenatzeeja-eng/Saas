import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicProduct } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { ProductGallery } from "@/features/storefront/ProductGallery";
import { richTextClass } from "@/features/storefront/richText";
import { sf } from "@/features/storefront/sfClasses";
import { ProductBuyBox } from "@/features/storefront/cart/AddToCart";

export async function generateMetadata({ params }) {
	const { slug, id } = await params;
	const data = await getPublicProduct(slug, id);
	if (!data) return {};
	return { title: `${data.product.name} | ${data.store.name}` };
}

export default async function ProductPage({ params }) {
	const { slug, id } = await params;
	const data = await getPublicProduct(slug, id);
	if (!data) notFound();
	const { store, product } = data;

	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-10`}>
				<nav className={`text-xs ${sf.muted}`}>
					<Link href={`/${store.slug}`} className={sf.link}>
						Home
					</Link>
					<span className="mx-2">/</span>
					<span>{product.name}</span>
				</nav>

				<div className="mt-6 grid gap-10 md:grid-cols-2 lg:gap-16">
					<ProductGallery images={product.images} name={product.name} />

					<div className="space-y-6">
						<div>
							<h1 className={`${sf.heading} text-3xl font-semibold sm:text-4xl`}>
								{product.name}
							</h1>
							{product.sku && (
								<p className={`mt-2 text-xs ${sf.muted}`}>SKU: {product.sku}</p>
							)}
						</div>

						<ProductBuyBox slug={store.slug} product={product} />

						{/* Description is sanitized HTML from the backend */}
						{(product.description?.replace(/<[^>]*>/g, "").trim() || product.description?.includes("<img")) && (
							<div className={`border-t pt-6 ${sf.border}`}>
								<h2 className={`${sf.heading} mb-2 text-lg font-semibold`}>Description</h2>
								<div
									className={richTextClass}
									dangerouslySetInnerHTML={{ __html: product.description }}
								/>
							</div>
						)}
					</div>
				</div>
			</main>
		</StoreShell>
	);
}
