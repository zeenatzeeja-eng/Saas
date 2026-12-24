import { CartProvider } from "@/features/storefront/cart/CartProvider";
import { CustomerProvider } from "@/features/storefront/account/CustomerProvider";

// Every storefront page shares one cart and one shopper session per store.
export default async function StoreLayout({ children, params }) {
	const { slug } = await params;
	return (
		<CustomerProvider slug={slug}>
			<CartProvider slug={slug}>{children}</CartProvider>
		</CustomerProvider>
	);
}
