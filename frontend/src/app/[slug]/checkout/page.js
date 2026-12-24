import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { CheckoutForm } from "@/features/storefront/cart/CheckoutForm";
import { sf } from "@/features/storefront/sfClasses";

export async function generateMetadata({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	return data ? { title: `Checkout | ${data.store.name}` } : {};
}

export default async function CheckoutPage({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	if (!data) notFound();
	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-10`}>
				<Suspense>
					<CheckoutForm slug={slug} />
				</Suspense>
			</main>
		</StoreShell>
	);
}
