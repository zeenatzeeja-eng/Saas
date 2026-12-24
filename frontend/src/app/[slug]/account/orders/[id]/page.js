import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { AccountOrder } from "@/features/storefront/account/AccountOrder";
import { sf } from "@/features/storefront/sfClasses";

export const metadata = { title: "Order details", robots: { index: false } };

export default async function Page({ params }) {
	const { slug, id } = await params;
	const data = await getPublicStore(slug);
	if (!data) notFound();
	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-12`}>
				<AccountOrder slug={slug} orderId={id} returnDays={data.store.returnDays} />
			</main>
		</StoreShell>
	);
}
