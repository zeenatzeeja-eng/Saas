import { ProductFormPage } from "@/features/products/ProductFormPage";

export default async function Page({ params }) {
	const { id } = await params;
	return <ProductFormPage productId={id} />;
}
