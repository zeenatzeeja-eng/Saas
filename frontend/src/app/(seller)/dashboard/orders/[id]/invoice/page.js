import { SellerInvoice } from "@/features/orders/SellerInvoice";

export default async function Page({ params }) {
	const { id } = await params;
	return <SellerInvoice orderId={id} />;
}
