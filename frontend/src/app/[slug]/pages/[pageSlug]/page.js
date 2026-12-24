import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { richTextClass } from "@/features/storefront/richText";
import { sf } from "@/features/storefront/sfClasses";

export async function generateMetadata({ params }) {
	const { slug, pageSlug } = await params;
	const data = await getPublicStore(slug);
	const page = data?.pages?.find((p) => p.slug === pageSlug);
	return page ? { title: `${page.title} | ${data.store.name}` } : {};
}

export default async function PageView({ params }) {
	const { slug, pageSlug } = await params;
	const data = await getPublicStore(slug);
	if (!data) notFound();

	const page = data.pages?.find((p) => p.slug === pageSlug);
	if (!page) notFound();

	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-14`}>
				<article className="mx-auto max-w-2xl">
					<h1 className={`${sf.heading} text-3xl font-semibold sm:text-4xl`}>
						{page.title}
					</h1>
					<div
						className={`mt-8 ${richTextClass}`}
						dangerouslySetInnerHTML={{ __html: page.content }}
					/>
				</article>
			</main>
		</StoreShell>
	);
}
