"use client";

import { useEffect, useState } from "react";
import { Alert, LoadingBlock } from "@/components/ui";
import { useStore } from "@/features/store/useStore";
import { Invoice } from "@/features/invoice/Invoice";
import { PrintBar } from "@/features/invoice/PrintBar";
import { getOrder } from "./ordersApi";

export function SellerInvoice({ orderId }) {
	const { store } = useStore();
	const [order, setOrder] = useState(null);
	const [error, setError] = useState("");
	useEffect(() => {
		let cancelled = false;
		getOrder(orderId)
			.then((d) => !cancelled && setOrder(d.order))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [orderId]);

	if (error) return <Alert tone="error">{error}</Alert>;
	if (!order || !store) return <LoadingBlock />;
	return (
		<div>
			<PrintBar backHref={`/dashboard/orders/${orderId}`} backLabel={`Order #${order.orderNumber}`} />
			<Invoice store={store} order={order} />
		</div>
	);
}
