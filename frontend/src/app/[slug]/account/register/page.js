import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { AuthForm } from "@/features/storefront/account/AuthForm";
import { sf } from "@/features/storefront/sfClasses";

export async function generateMetadata({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	return data ? { title: `Create account | ${data.store.name}` } : {};
}

export default async function Page({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	if (!data) notFound();
	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-12`}>
				<Suspense>
					<AuthForm slug={slug} mode="register" />
				</Suspense>
			</main>
		</StoreShell>
	);
}
