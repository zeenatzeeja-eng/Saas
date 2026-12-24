import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { StoreResetPassword } from "@/features/storefront/account/PasswordReset";
import { sf } from "@/features/storefront/sfClasses";

export const metadata = { title: "Reset password", robots: { index: false } };

export default async function Page({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	if (!data) notFound();
	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-12`}>
				<Suspense>
					<StoreResetPassword slug={slug} />
				</Suspense>
			</main>
		</StoreShell>
	);
}
