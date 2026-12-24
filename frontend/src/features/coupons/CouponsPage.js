"use client";

import { useEffect, useState } from "react";
import {
	Alert,
	Badge,
	Button,
	Card,
	Drawer,
	EmptyState,
	Field,
	Input,
	LoadingBlock,
	PageHeader,
	SegmentedControl,
	Switch,
} from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { formatRs } from "@/features/products/productStatus";
import { createCoupon, deleteCoupon, listCoupons, updateCoupon } from "./couponsApi";

const TYPES = [
	{ value: "percent", label: "% off" },
	{ value: "fixed", label: "Rs off" },
	{ value: "free_delivery", label: "Free delivery" },
];

const toDateInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");

function describe(c) {
	if (c.type === "percent") return `${c.value}% off`;
	if (c.type === "fixed") return `${formatRs(c.value)} off`;
	return "Free delivery";
}

function couponState(c) {
	const now = Date.now();
	if (!c.isActive) return { label: "Off", tone: "neutral" };
	if (c.endsAt && new Date(c.endsAt).getTime() < now) return { label: "Expired", tone: "neutral" };
	if (c.startsAt && new Date(c.startsAt).getTime() > now) return { label: "Scheduled", tone: "info" };
	if (c.maxUses !== null && c.usedCount >= c.maxUses) return { label: "Used up", tone: "neutral" };
	return { label: "Active", tone: "success" };
}

function CouponEditor({ coupon, onSaved, onClose }) {
	const [form, setForm] = useState(() => ({
		code: coupon?.code ?? "",
		type: coupon?.type ?? "percent",
		value: coupon ? (coupon.type === "fixed" ? String(coupon.value / 100) : String(coupon.value)) : "10",
		minSubtotal: coupon?.minSubtotal ? String(coupon.minSubtotal / 100) : "",
		maxUses: coupon?.maxUses ? String(coupon.maxUses) : "",
		startsAt: toDateInput(coupon?.startsAt),
		endsAt: toDateInput(coupon?.endsAt),
		isActive: coupon?.isActive ?? true,
	}));
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

	async function save() {
		setBusy(true);
		setError("");
		const body = {
			code: form.code,
			type: form.type,
			value: form.type === "fixed" ? Math.round(Number(form.value || 0) * 100) : form.type === "percent" ? Number(form.value || 0) : 0,
			minSubtotal: Math.round(Number(form.minSubtotal || 0) * 100),
			maxUses: form.maxUses ? Number(form.maxUses) : null,
			startsAt: form.startsAt || null,
			// End date counts the whole day.
			endsAt: form.endsAt ? `${form.endsAt}T23:59:59` : null,
			isActive: form.isActive,
		};
		try {
			const d = coupon ? await updateCoupon(coupon.id, body) : await createCoupon(body);
			onSaved(d.coupon, coupon ? "Coupon updated" : "Coupon created");
		} catch (err) {
			setError(err.message);
			setBusy(false);
		}
	}

	return (
		<Drawer
			title={coupon ? "Edit coupon" : "New coupon"}
			description="Customers type the code at checkout."
			onClose={onClose}
			footer={
				<>
					<Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
					<Button onClick={save} loading={busy}>Save coupon</Button>
				</>
			}
		>
			<div className="space-y-5">
				<Field label="Code" htmlFor="c-code" hint="Letters, numbers, - or _. Not case sensitive.">
					<Input id="c-code" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="EID20" maxLength={30} className="font-mono uppercase" />
				</Field>
				<Field label="Discount">
					<SegmentedControl label="Discount type" options={TYPES} value={form.type} onChange={(type) => setForm((f) => ({ ...f, type }))} />
				</Field>
				{form.type !== "free_delivery" && (
					<Field label={form.type === "percent" ? "Percent off" : "Amount off (Rs)"} htmlFor="c-value">
						<Input id="c-value" type="number" min={1} max={form.type === "percent" ? 100 : undefined} value={form.value} onChange={set("value")} className="max-w-40" />
					</Field>
				)}
				<div className="grid gap-4 sm:grid-cols-2">
					<Field label="Minimum order (Rs)" htmlFor="c-min" optional>
						<Input id="c-min" type="number" min={0} value={form.minSubtotal} onChange={set("minSubtotal")} placeholder="0" />
					</Field>
					<Field label="Total uses allowed" htmlFor="c-max" optional hint="Empty = unlimited">
						<Input id="c-max" type="number" min={1} value={form.maxUses} onChange={set("maxUses")} />
					</Field>
					<Field label="Starts" htmlFor="c-start" optional>
						<Input id="c-start" type="date" value={form.startsAt} onChange={set("startsAt")} />
					</Field>
					<Field label="Ends" htmlFor="c-end" optional>
						<Input id="c-end" type="date" value={form.endsAt} onChange={set("endsAt")} />
					</Field>
				</div>
				<Switch label="Active" description="Turn off to pause the code without deleting it." checked={form.isActive} onChange={(isActive) => setForm((f) => ({ ...f, isActive }))} />
				<Alert tone="error">{error}</Alert>
			</div>
		</Drawer>
	);
}

export function CouponsPage() {
	const [coupons, setCoupons] = useState(null);
	const [editor, setEditor] = useState(null); // { coupon } | null
	const [notice, setNotice] = useState("");
	const [error, setError] = useState("");

	useEffect(() => {
		listCoupons()
			.then((d) => setCoupons(d.coupons))
			.catch((err) => setError(err.message));
	}, []);

	async function remove(c) {
		if (!window.confirm(`Delete the code ${c.code}?`)) return;
		try {
			await deleteCoupon(c.id);
			setCoupons((list) => list.filter((x) => x.id !== c.id));
			setNotice(`${c.code} deleted`);
		} catch (err) {
			setError(err.message);
		}
	}

	return (
		<div className="space-y-5">
			<PageHeader
				title="Coupons"
				description="Discount codes for sales, festivals and loyal customers."
				actions={
					<Button onClick={() => setEditor({ coupon: null })}>
						<Icon name="plus" className="h-4 w-4" />
						New coupon
					</Button>
				}
			/>
			<Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert>
			<Alert tone="error">{error}</Alert>
			{!coupons && !error && <LoadingBlock />}
			{coupons && (
				<Card className="overflow-hidden">
					{coupons.length === 0 ? (
						<EmptyState
							icon={<Icon name="coupons" />}
							title="No coupons yet"
							description="Create a code like EID20 for 20% off, or FREESHIP for free delivery."
							action={<Button onClick={() => setEditor({ coupon: null })}>Create a coupon</Button>}
						/>
					) : (
						<ul className="divide-y divide-zinc-100">
							{coupons.map((c) => {
								const st = couponState(c);
								return (
									<li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
										<span className="rounded-md border border-dashed border-brand-300 bg-brand-50 px-3 py-1 font-mono text-sm font-semibold text-brand-700">
											{c.code}
										</span>
										<div className="min-w-0 flex-1">
											<p className="text-sm font-medium text-zinc-900">{describe(c)}</p>
											<p className="text-xs text-zinc-500">
												{c.minSubtotal ? `Min order ${formatRs(c.minSubtotal)} · ` : ""}
												Used {c.usedCount}{c.maxUses ? ` of ${c.maxUses}` : ""} times
												{c.endsAt ? ` · ends ${new Date(c.endsAt).toLocaleDateString("en-PK")}` : ""}
											</p>
										</div>
										<Badge tone={st.tone}>{st.label}</Badge>
										<Button size="sm" variant="secondary" onClick={() => setEditor({ coupon: c })}>
											<Icon name="pencil" className="h-3.5 w-3.5" />
											Edit
										</Button>
										<Button size="sm" variant="danger-outline" onClick={() => remove(c)} aria-label={`Delete ${c.code}`}>
											<Icon name="trash" className="h-3.5 w-3.5" />
										</Button>
									</li>
								);
							})}
						</ul>
					)}
				</Card>
			)}
			{editor && (
				<CouponEditor
					coupon={editor.coupon}
					onClose={() => setEditor(null)}
					onSaved={(saved, message) => {
						setCoupons((list) =>
							list.some((x) => x.id === saved.id) ? list.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...list],
						);
						setNotice(message);
						setEditor(null);
					}}
				/>
			)}
		</div>
	);
}
