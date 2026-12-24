"use client";

import { Card, PageHeader } from "@/components/ui";
import { MediaGrid } from "./MediaGrid";

export function MediaPage() {
	return (
		<div className="space-y-5">
			<PageHeader title="Media library" description="Images for your pages, blog posts and product descriptions. Use the Image button in any editor to insert them." />
			<Card className="p-5">
				<MediaGrid />
			</Card>
		</div>
	);
}
