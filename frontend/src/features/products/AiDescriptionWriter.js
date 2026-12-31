"use client";

import { useEffect, useState } from "react";
import { Button, Field, Modal, Textarea } from "@/components/ui";
import { PlanErrorMessage } from "@/features/billing/Locked";
import { getAiWriterStatus, writeDescriptionWithAi } from "./productsApi";

const creditsLeftText = ({ used, limit }) =>
	limit === null ? "Unlimited AI credits" : `${Math.max(limit - used, 0)} of ${limit} AI credits left this month`;

// "Write with AI" next to the description: the seller adds a few details, the AI writes
// the text, and it replaces the description (the seller can edit it after).
export function AiDescriptionWriter({ productName, categoryName, hasDescription, onWritten, disabled }) {
	const [status, setStatus] = useState(null);
	const [open, setOpen] = useState(false);
	const [notes, setNotes] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);

	useEffect(() => {
		getAiWriterStatus()
			.then(setStatus)
			.catch(() => setStatus(null)); // no AI = no button
	}, []);

	if (!status?.enabled) return null;
	const name = productName.trim();

	async function write() {
		if (hasDescription && !window.confirm("Replace your current description with the AI's text?")) return;
		setBusy(true);
		setError(null);
		try {
			const res = await writeDescriptionWithAi({ name, category: categoryName ?? "", notes: notes.trim() });
			setStatus((s) => ({ ...s, credits: res.credits }));
			onWritten(res.description);
			setOpen(false);
		} catch (err) {
			setError(err);
		} finally {
			setBusy(false);
		}
	}

	return (
		<>
			<div className="flex flex-wrap items-center gap-3">
				<Button
					size="sm"
					variant="secondary"
					disabled={disabled || name.length < 2}
					onClick={() => {
						setError(null);
						setOpen(true);
					}}
				>
					✨ Write with AI
				</Button>
				<span className="text-xs text-zinc-500">
					{name.length < 2 ? "Type the product name first. " : ""}
					{creditsLeftText(status.credits)}
				</span>
			</div>
			{open && (
				<Modal
					title="Write the description with AI"
					description={`For "${name}"${categoryName ? ` in ${categoryName}` : ""}. Uses 1 AI credit.`}
					onClose={() => setOpen(false)}
					footer={
						<>
							<Button variant="secondary" onClick={() => setOpen(false)}>
								Cancel
							</Button>
							<Button loading={busy} onClick={write}>
								Write description
							</Button>
						</>
					}
				>
					<div className="space-y-3">
						<Field
							label="Key details"
							htmlFor="ai-notes"
							optional
							hint="Shade, size, skin type, ingredients, what makes it special. The AI only uses what you write here, so add the real details."
						>
							<Textarea
								id="ai-notes"
								rows={4}
								maxLength={500}
								value={notes}
								onChange={(e) => setNotes(e.target.value)}
								placeholder="e.g. matte finish, 12 shades, lasts 8 hours, for all skin types"
							/>
						</Field>
						<PlanErrorMessage error={error} />
						<p className="text-xs text-zinc-500">{creditsLeftText(status.credits)}. Check the text before saving: you know your product best.</p>
					</div>
				</Modal>
			)}
		</>
	);
}
