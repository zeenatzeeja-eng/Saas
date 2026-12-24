import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { AccountInvoice } from "@/features/storefront/account/AccountInvoice";

export const metadata = { title: "Invoice", robots: { index: false } };

export default async function Page({ params }) {
	const { slug, id } = await params;
	const data = await getPublicStore(slug);
	if (!data) notFound();
	return <AccountInvoice slug={slug} orderId={id} store={data.store} />;
}
