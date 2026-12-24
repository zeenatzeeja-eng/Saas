import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { AccountHome } from "@/features/storefront/account/AccountHome";
import { sf } from "@/features/storefront/sfClasses";

export const metadata = { title: "My account", robots: { index: false } };

export default async function Page({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	if (!data) notFound();
	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-12`}>
				<AccountHome slug={slug} />
			</main>
		</StoreShell>
	);
}
