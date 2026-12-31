"use client";

import { useState } from "react";
import { Alert, Button, Field, Input, Modal, SegmentedControl } from "@/components/ui";
import { formatPrice } from "@/features/storefront/format";
import { IMAGE_ACCEPT, prepareImage } from "@/lib/prepareImage";
import { submitManualPayment } from "./billingApi";

export const METHOD_LABELS = { bank_transfer: "Bank transfer", jazzcash: "JazzCash", easypaisa: "Easypaisa" };
const METHODS = Object.entries(METHOD_LABELS).map(([value, label]) => ({ value, label }));

// Pay by bank transfer / JazzCash: shows where to send money, then takes the receipt.
// The plan changes only after the platform admin approves it.
export function ManualPaymentModal({ plan, instructions, onClose, onSent }) {
	const [method, setMethod] = useState("bank_transfer");
	const [reference, setReference] = useState("");
	const [file, setFile] = useState(null);
	const [preparing, setPreparing] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	async function pickFile(e) {
		const picked = e.target.files?.[0];
		if (!picked) return;
		setError("");
		setPreparing(true);
		try {
			setFile(await prepareImage(picked, { maxSide: 1800 })); // big phone screenshots are shrunk
		} catch (err) {
			setError(err.message);
			setFile(null);
		} finally {
			setPreparing(false);
		}
	}

	async function send(e) {
		e.preventDefault();
		if (reference.trim().length < 3) return setError("Enter the transaction ID from your receipt");
		if (!file) return setError("Upload a photo or screenshot of your receipt");
		const form = new FormData();
		form.append("plan", plan.key);
		form.append("method", method);
		form.append("reference", reference.trim());
		form.append("image", file);
		setBusy(true);
		setError("");
		try {
			const { billing } = await submitManualPayment(form);
			onSent(billing);
		} catch (err) {
			setError(err.message);
			setBusy(false);
		}
	}

	return (
		<Modal
			title={`Pay for ${plan.name} by bank transfer`}
			description={`${formatPrice(plan.priceMonthly)} for 30 days`}
			onClose={onClose}
			footer={
				<>
					<Button variant="secondary" onClick={onClose}>
						Cancel
					</Button>
					<Button type="submit" form="manual-payment" loading={busy} disabled={preparing}>
						Send receipt
					</Button>
				</>
			}
		>
			<form id="manual-payment" onSubmit={send} className="space-y-4">
				<div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
					<p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">1. Send {formatPrice(plan.priceMonthly)} to</p>
					<p className="mt-1 whitespace-pre-line text-sm text-zinc-800">{instructions}</p>
				</div>
				<p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">2. Tell us how you paid</p>
				<SegmentedControl label="Payment method" options={METHODS} value={method} onChange={setMethod} />
				<Field label="Transaction ID / reference" htmlFor="mp-ref" hint="Printed on your receipt or in the confirmation SMS.">
					<Input id="mp-ref" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} placeholder="e.g. 0123456789" />
				</Field>
				<Field label="Receipt photo or screenshot" htmlFor="mp-file" hint={preparing ? "Preparing image…" : "JPG, PNG or WebP."}>
					<input id="mp-file" type="file" accept={IMAGE_ACCEPT} onChange={pickFile} className="block w-full text-sm" />
				</Field>
				<Alert tone="error">{error}</Alert>
				<p className="text-xs text-zinc-500">Your plan starts as soon as the platform admin checks the payment.</p>
			</form>
		</Modal>
	);
}
