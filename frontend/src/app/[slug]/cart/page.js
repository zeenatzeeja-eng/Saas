import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { CartView } from "@/features/storefront/cart/CartView";
import { sf } from "@/features/storefront/sfClasses";

export async function generateMetadata({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	return data ? { title: `Cart | ${data.store.name}` } : {};
}

export default async function CartPage({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	if (!data) notFound();
	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-10`}>
				<CartView slug={slug} />
			</main>
		</StoreShell>
	);
}
