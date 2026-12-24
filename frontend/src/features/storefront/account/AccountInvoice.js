"use client";

import { useEffect, useState } from "react";
import { myOrder } from "./accountApi";
import { Invoice } from "@/features/invoice/Invoice";
import { PrintBar } from "@/features/invoice/PrintBar";

export function AccountInvoice({ slug, orderId, store }) {
	const [order, setOrder] = useState(null);
	const [error, setError] = useState("");
	useEffect(() => {
		let cancelled = false;
		myOrder(slug, orderId)
			.then((d) => !cancelled && setOrder(d.order))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [slug, orderId]);
	return (
		<main className="min-h-screen bg-zinc-100 px-4 py-8 print:bg-white print:p-0">
			<PrintBar backHref={`/${slug}/account/orders/${orderId}`} backLabel="Back to order" />
			{error && <p className="text-center text-red-600">{error}</p>}
			{order && <Invoice store={store} order={order} />}
		</main>
	);
}
