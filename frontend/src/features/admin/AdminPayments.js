"use client";

import { useEffect, useState } from "react";
import {
	Alert,
	Badge,
	Button,
	Card,
	CardHeader,
	EmptyState,
	Field,
	LoadingBlock,
	Modal,
	PageHeader,
	SegmentedControl,
	Switch,
	Textarea,
} from "@/components/ui";
import { formatPrice } from "@/features/storefront/format";
import { METHOD_LABELS } from "@/features/billing/ManualPaymentModal";
import { approvePayment, getManualSettings, listPayments, rejectPayment, saveManualSettings } from "./adminApi";

const STATUS_TONE = { pending: "warning", approved: "success", rejected: "danger" };
const FILTERS = [
	{ value: "pending", label: "Waiting" },
	{ value: "approved", label: "Approved" },
	{ value: "rejected", label: "Rejected" },
	{ value: "", label: "All" },
];
const PLAN_NAMES = { pro: "Pro", business: "Business" };
const formatDate = (iso) =>
	new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });

// Where sellers send money. Shown on their Billing page when switched on.
function ManualSettingsCard({ onSaved }) {
	const [form, setForm] = useState(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	useEffect(() => {
		getManualSettings()
			.then((d) => setForm(d.manualPayment))
			.catch((err) => setError(err.message));
	}, []);
	async function save(e) {
		e.preventDefault();
		setBusy(true);
		setError("");
		try {
			const d = await saveManualSettings(form);
			setForm(d.manualPayment);
			onSaved("Bank transfer details saved");
		} catch (err) {
			setError(err.message);
		} finally {
			setBusy(false);
		}
	}
	return (
		<Card>
			<CardHeader title="Bank transfer / JazzCash" description="Sellers see these details on their Billing page and upload a receipt." />
			{!form ? (
				<div className="p-5">{error ? <Alert tone="error">{error}</Alert> : <LoadingBlock />}</div>
			) : (
				<form onSubmit={save} className="space-y-4 p-5">
					<Switch
						label="Accept bank transfer payments"
						description="Each approved receipt gives the plan for 30 days."
						checked={form.enabled}
						onChange={(enabled) => setForm((f) => ({ ...f, enabled }))}
					/>
					<Field label="Account details" htmlFor="mp-instructions" hint="Bank name, account title and number; JazzCash / Easypaisa number. Shown exactly as written.">
						<Textarea
							id="mp-instructions"
							rows={4}
							maxLength={2000}
							value={form.instructions}
							onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
						/>
					</Field>
					<Alert tone="error">{error}</Alert>
					<Button type="submit" size="sm" loading={busy}>
						Save details
					</Button>
				</form>
			)}
		</Card>
	);
}

function RejectModal({ payment, onClose, onDone }) {
	const [reason, setReason] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	async function submit(e) {
		e.preventDefault();
		setBusy(true);
		setError("");
		try {
			await rejectPayment(payment.id, reason);
			onDone();
		} catch (err) {
			setError(err.message);
			setBusy(false);
		}
	}
	return (
		<Modal
			title="Reject receipt"
			description={`${payment.store?.name ?? "Store"} · ${formatPrice(payment.amount)}`}
			onClose={onClose}
			footer={
				<>
					<Button variant="secondary" onClick={onClose}>
						Cancel
					</Button>
					<Button type="submit" form="reject-payment" variant="danger" loading={busy}>
						Reject
					</Button>
				</>
			}
		>
			<form id="reject-payment" onSubmit={submit} className="space-y-3">
				<Field label="Reason (the seller sees this)" htmlFor="reject-reason">
					<Textarea
						id="reject-reason"
						rows={3}
						maxLength={300}
						value={reason}
						onChange={(e) => setReason(e.target.value)}
						placeholder="e.g. The amount on the receipt is Rs 2,000, not Rs 2,500."
					/>
				</Field>
				<Alert tone="error">{error}</Alert>
			</form>
		</Modal>
	);
}

function PaymentRow({ payment, onApprove, onReject, busy }) {
	return (
		<li className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
			<div className="flex gap-4">
				<a href={payment.receiptUrl} target="_blank" rel="noreferrer" className="shrink-0" title="Open receipt">
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img src={payment.receiptUrl} alt="Receipt" className="h-20 w-16 rounded-md border border-zinc-200 object-cover" />
				</a>
				<div className="space-y-1 text-sm">
					<div className="flex flex-wrap items-center gap-2">
						<p className="font-semibold text-zinc-900">{payment.store?.name ?? "Deleted store"}</p>
						<Badge tone={STATUS_TONE[payment.status]}>{payment.status}</Badge>
					</div>
					<p className="text-zinc-500">{payment.store?.ownerEmail}</p>
					<p className="text-zinc-700">
						{PLAN_NAMES[payment.plan] ?? payment.plan} plan · <strong>{formatPrice(payment.amount)}</strong> ·{" "}
						{METHOD_LABELS[payment.method]} · ref <span className="font-mono">{payment.reference}</span>
					</p>
					<p className="text-xs text-zinc-500">
						Sent {formatDate(payment.createdAt)}
						{payment.status === "approved" && payment.periodEnd && ` · paid until ${formatDate(payment.periodEnd)}`}
						{payment.status === "rejected" && payment.rejectReason && ` · ${payment.rejectReason}`}
					</p>
				</div>
			</div>
			{payment.status === "pending" && (
				<div className="flex shrink-0 gap-2">
					<Button size="sm" variant="danger-outline" disabled={busy} onClick={onReject}>
						Reject
					</Button>
					<Button size="sm" loading={busy} onClick={onApprove}>
						Approve
					</Button>
				</div>
			)}
		</li>
	);
}

export function AdminPayments() {
	const [filter, setFilter] = useState("pending");
	const [data, setData] = useState(null);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [busyId, setBusyId] = useState("");
	const [rejecting, setRejecting] = useState(null);
	const [reload, setReload] = useState(0);

	useEffect(() => {
		let cancelled = false;
		listPayments({ status: filter, limit: 50 })
			.then((d) => !cancelled && setData(d))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [filter, reload]);

	async function approve(p) {
		setBusyId(p.id);
		setError("");
		try {
			const { payment } = await approvePayment(p.id);
			setNotice(`${p.store?.name ?? "Store"} is on ${PLAN_NAMES[p.plan]} until ${formatDate(payment.periodEnd)}`);
			setReload((n) => n + 1);
		} catch (err) {
			setError(err.message);
		} finally {
			setBusyId("");
		}
	}

	return (
		<div className="space-y-5">
			<PageHeader title="Payments" description="Plan payments sent by bank transfer, JazzCash or Easypaisa. Check the receipt, then approve or reject it." />
			<Alert tone="success" onDismiss={() => setNotice("")}>
				{notice}
			</Alert>
			<Alert tone="error">{error}</Alert>
			<ManualSettingsCard onSaved={setNotice} />

			<Card>
				<div className="border-b border-zinc-100 p-4">
					<div className="max-w-md">
						<SegmentedControl label="Show" options={FILTERS} value={filter} onChange={setFilter} />
					</div>
				</div>
				{!data ? (
					<div className="p-5">
						<LoadingBlock />
					</div>
				) : data.payments.length === 0 ? (
					<EmptyState title={filter === "pending" ? "No receipts waiting" : "No payments here yet"} />
				) : (
					<ul className="divide-y divide-zinc-100">
						{data.payments.map((p) => (
							<PaymentRow key={p.id} payment={p} busy={busyId === p.id} onApprove={() => approve(p)} onReject={() => setRejecting(p)} />
						))}
					</ul>
				)}
			</Card>

			{rejecting && (
				<RejectModal
					payment={rejecting}
					onClose={() => setRejecting(null)}
					onDone={() => {
						setNotice("Receipt rejected; the seller can see your reason.");
						setRejecting(null);
						setReload((n) => n + 1);
					}}
				/>
			)}
		</div>
	);
}
