import { HomePreview } from "@/features/storefront/home/HomePreview";

export const metadata = { title: "Preview", robots: { index: false } };

// Live preview shown inside the dashboard's "Customize home" screen.
// It loads the seller's unpublished draft, so it needs the seller login.
export default function Page() {
	return <HomePreview />;
}
