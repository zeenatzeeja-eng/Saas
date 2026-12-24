import { notFound } from "next/navigation";
import { getPublicStore, StorePageView } from "@/features/storefront/StorePage";
import { THEMES } from "@/features/storefront/themes/presets";

export async function generateMetadata({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	return data ? { title: data.store.name } : {};
}

// ?preview=<theme key> shows the home page in another theme without saving it.
// It only changes colors and fonts for this one view.
export default async function Page({ params, searchParams }) {
	const { slug } = await params;
	const { preview } = await searchParams;
	const data = await getPublicStore(slug);
	if (!data) notFound();
	const previewKey = THEMES.some((t) => t.key === preview) ? preview : undefined;
	return <StorePageView data={data} previewKey={previewKey} />;
}
