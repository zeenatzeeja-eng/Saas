import { notFound } from "next/navigation";
import { getPublicStore } from "@/features/storefront/StorePage";
import { Invoice } from "@/features/invoice/Invoice";
import { PrintBar } from "@/features/invoice/PrintBar";

const API_URL = process.env.NEXT_PUBLIC_API_URL;
export const metadata = { title: "Invoice", robots: { index: false } };

// Guest invoice: the secret order token proves it is the buyer's order.
export default async function Page({ params, searchParams }) {
	const { slug, id } = await params;
	const { token } = await searchParams;
	const [data, res] = await Promise.all([
		getPublicStore(slug),
		fetch(`${API_URL}/api/public/stores/${slug}/orders/${encodeURIComponent(id)}?token=${encodeURIComponent(token ?? "")}`, { cache: "no-store" }),
	]);
	if (!data || !res.ok) notFound();
	const { order } = await res.json();
	return (
		<main className="min-h-screen bg-zinc-100 px-4 py-8 print:bg-white print:p-0">
			<PrintBar backHref={`/${slug}/orders/${id}?token=${token}`} backLabel="Back to order" />
			<Invoice store={data.store} order={order} />
		</main>
	);
}
