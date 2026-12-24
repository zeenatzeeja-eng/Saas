"use client";

import { useState } from "react";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import { PageFields, pageError, pageFormValue, toPage } from "./PageFields";

// Full-screen editor for one page. page null = new page.
export function PageEditor({ page, pages, storeSlug, onSave, onCancel, busy, error }) {
	const [value, setValue] = useState(() => pageFormValue(page));
	const [localError, setLocalError] = useState("");

	function handleSave() {
		const problem = pageError(value, pages, page?.slug ?? null);
		if (problem) return setLocalError(problem);
		setLocalError("");
		onSave(toPage(value, page));
	}

	return (
		<div>
			<PageHeader
				title={page ? "Edit page" : "New page"}
				description="Use pages for your story, FAQs, shipping and return policies."
				actions={
					<>
						<Button variant="secondary" onClick={onCancel} disabled={busy}>
							Cancel
						</Button>
						<Button onClick={handleSave} loading={busy}>
							{busy ? "Saving..." : "Save page"}
						</Button>
					</>
				}
			/>
			<div className="space-y-4">
				<Alert tone="error">{localError || error}</Alert>
				<Card className="p-6">
					<PageFields
						value={value}
						onChange={(patch) => setValue((v) => ({ ...v, ...patch }))}
						storeSlug={storeSlug}
						disabled={busy}
					/>
				</Card>
			</div>
		</div>
	);
}
