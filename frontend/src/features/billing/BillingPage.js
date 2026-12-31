"use client";

import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, CardHeader, LoadingBlock, PageHeader, cx } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { formatPrice } from "@/features/storefront/format";
import { useStore } from "@/features/store/useStore";
import { choosePlan, getBilling, openPortal, syncCheckout } from "./billingApi";
import { FEATURE_INFO, LIMIT_INFO, formatLimit } from "./planInfo";
import { METHOD_LABELS, ManualPaymentModal } from "./ManualPaymentModal";

const formatDate = (iso) =>
	new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });

const priceLabel = (plan) => `${formatPrice(plan.priceMonthly)} / month`;

// What the plan's status means for the seller, in one badge and one line.
function statusInfo(plan, sub) {
	const end = sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd) : null;
	if (sub.status === "trialing") return { badge: "Free trial", tone: "brand", line: end && `Trial ends on ${end}` };
	if (sub.status === "past_due") return { badge: "Payment due", tone: "warning", line: end && `Payment was due on ${end}` };
	if (plan.key === "free") return { badge: "Active", tone: "success", line: null };
	if (!end) return { badge: "Active", tone: "success", line: null };
	return {
		badge: "Active",
		tone: "success",
		line: sub.provider === "stripe" ? `Renews on ${end}` : `Paid until ${end}`,
	};
}

function UsageBar({ label, used, max }) {
	const unlimited = max === null;
	const pct = unlimited ? 0 : Math.min(100, Math.round((used / Math.max(max, 1)) * 100));
	return (
		<div>
			<div className="flex items-baseline justify-between text-sm">
				<span className="font-medium text-zinc-800">{label}</span>
				<span className="text-zinc-500">{unlimited ? `${used} · unlimited` : `${used} of ${max}`}</span>
			</div>
			{!unlimited && (
				<div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100">
					<div
						className={cx("h-full rounded-full", pct >= 90 ? "bg-amber-500" : "bg-brand-600")}
						style={{ width: `${pct}%` }}
					/>
				</div>
			)}
		</div>
	);
}

function PlanColumn({ plan, current, showTrial, action, second, busy }) {
	const isCurrent = plan.key === current.key;
	const isHigher = plan.priceMonthly > current.priceMonthly;
	return (
		<Card className={cx("flex flex-col p-5", isCurrent && "ring-2 ring-brand-600")}>
			<div className="flex items-center justify-between gap-2">
				<p className="text-base font-semibold text-zinc-900">{plan.name}</p>
				{isCurrent && <Badge tone="brand">Your plan</Badge>}
			</div>
			<p className="mt-2 text-2xl font-semibold text-zinc-900">{priceLabel(plan)}</p>
			<p className="mt-1 h-4 text-xs text-zinc-500">
				{showTrial && isHigher && plan.trialDays > 0 ? `${plan.trialDays}-day free trial` : ""}
			</p>

			<ul className="mt-4 space-y-2 border-t border-zinc-100 pt-4 text-sm">
				{LIMIT_INFO.map((l) => (
					<li key={l.key} className="flex items-baseline justify-between gap-3">
						<span className="text-zinc-600">{l.label}</span>
						<span className="font-medium text-zinc-900">
							{plan.limits[l.key] === 0 ? "–" : formatLimit(plan.limits[l.key])}
						</span>
					</li>
				))}
			</ul>

			<ul className="mt-4 flex-1 space-y-2 border-t border-zinc-100 pt-4 text-sm">
				{FEATURE_INFO.map((f) => {
					const on = plan.features[f.key];
					return (
						<li key={f.key} className={cx("flex items-start gap-2", on ? "text-zinc-800" : "text-zinc-400")}>
							<span className="mt-0.5 shrink-0">
								{on ? <Icon name="check" className="h-4 w-4 text-brand-600" /> : <span className="inline-block w-4 text-center">–</span>}
							</span>
							<span>
								{f.label}
								{on && f.later && (
									<Badge tone="neutral" className="ml-2">
										Soon
									</Badge>
								)}
							</span>
						</li>
					);
				})}
			</ul>

			<div className="mt-5">
				{isCurrent ? (
					<Button variant="secondary" className="w-full" disabled>
						Current plan
					</Button>
				) : (
					<Button
						variant={isHigher ? "primary" : "secondary"}
						className="w-full"
						disabled={!action.enabled}
						loading={busy}
						onClick={action.onClick}
					>
						{action.label}
					</Button>
				)}
				{!isCurrent && second && (
					<Button variant="ghost" className="mt-2 w-full" disabled={!second.enabled} onClick={second.onClick}>
						{second.label}
					</Button>
				)}
				{!isCurrent && (second?.hint || action.hint) && (
					<p className="mt-2 text-center text-xs text-zinc-500">{second?.hint || action.hint}</p>
				)}
			</div>
		</Card>
	);
}

export function BillingPage() {
	const { reloadStore } = useStore();
	const [billing, setBilling] = useState(null);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [busy, setBusy] = useState(""); // plan key or "portal" while waiting
	const [manualFor, setManualFor] = useState(null); // plan being paid by bank transfer

	useEffect(() => {
		// Back from Stripe Checkout: ?checkout=success&session_id=... or ?checkout=cancelled
		const params = new URLSearchParams(window.location.search);
		const result = params.get("checkout");
		const sessionId = params.get("session_id");
		if (result) window.history.replaceState(null, "", "/dashboard/billing");
		const load =
			result === "success" && sessionId
				? syncCheckout(sessionId).then((d) => {
						setNotice(
							d.billing.subscription.status === "trialing"
								? `Your ${d.billing.plan.name} free trial has started.`
								: `You're on the ${d.billing.plan.name} plan now.`,
						);
						reloadStore().catch(() => {});
						return d;
					})
				: getBilling();
		load
			.then((d) => {
				setBilling(d.billing);
				if (result === "cancelled") setNotice("Checkout was cancelled. No payment was taken.");
			})
			.catch((err) => setError(err.message));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	async function upgrade(planKey) {
		setBusy(planKey);
		setError("");
		try {
			const res = await choosePlan(planKey);
			if (res.url) {
				window.location.assign(res.url); // Stripe's secure payment page
				return;
			}
			setBilling(res.billing);
			setNotice(`You're on the ${res.billing.plan.name} plan now.`);
			reloadStore().catch(() => {});
		} catch (err) {
			setError(err.message);
		}
		setBusy("");
	}

	async function manage() {
		setBusy("portal");
		setError("");
		try {
			const { url } = await openPortal();
			window.location.assign(url);
		} catch (err) {
			setError(err.message);
			setBusy("");
		}
	}

	if (!billing) return error ? <Alert tone="error">{error}</Alert> : <LoadingBlock />;

	const { plan, subscription, usage, plans, payments, manual } = billing;
	const status = statusInfo(plan, subscription);
	const onCard = subscription.provider === "stripe";
	const onManual = subscription.provider === "manual";
	const latest = manual.latest;
	const waiting = latest?.status === "pending";
	const planName = (key) => plans.find((p) => p.key === key)?.name ?? key;

	// Bank transfer / JazzCash for a paid plan: one receipt waits at a time.
	function bankAction(p) {
		return {
			enabled: !waiting,
			label: "Pay by bank transfer",
			onClick: () => setManualFor(p),
			hint: waiting ? "Your receipt is being checked." : null,
		};
	}

	// What each plan's button does for this store.
	function actionFor(p) {
		const higher = p.priceMonthly > plan.priceMonthly;
		const trial = !subscription.trialUsed && p.trialDays > 0 && higher && !onCard;
		if (p.priceMonthly === 0) {
			if (onManual) return { enabled: false, label: "Switch to Free", hint: "Your plan ends by itself when the paid period is over." };
			if (!payments.card) return { enabled: false, label: "Switch to Free" };
			// Going back to Free = cancelling the card subscription on Stripe's page.
			return onCard
				? { enabled: true, label: "Switch to Free", onClick: manage, hint: "Cancel on Stripe; you keep your plan until the period ends." }
				: { enabled: false, label: "Switch to Free", hint: "Ask the platform admin to change this plan." };
		}
		if (!payments.card) {
			return payments.manual && !onCard
				? bankAction(p)
				: { enabled: false, label: higher ? `Upgrade to ${p.name}` : `Switch to ${p.name}` };
		}
		return {
			enabled: true,
			label: trial ? `Start ${p.trialDays}-day free trial` : higher ? `Upgrade to ${p.name}` : `Switch to ${p.name}`,
			onClick: () => upgrade(p.key),
			hint: onCard ? "Your card subscription changes at once; Stripe adjusts the price." : null,
		};
	}

	return (
		<div className="space-y-6">
			<PageHeader title="Billing" description="Your plan, what your store uses, and what each plan includes." />
			<Alert tone="success" onDismiss={() => setNotice("")}>
				{notice}
			</Alert>
			<Alert tone="error">{error}</Alert>
			{waiting && (
				<Alert tone="info">
					Your {METHOD_LABELS[latest.method]} receipt for the {planName(latest.plan)} plan ({formatPrice(latest.amount)}, ref{" "}
					{latest.reference}) was sent on {formatDate(latest.createdAt)}. Your plan changes as soon as it is approved.
				</Alert>
			)}
			{latest?.status === "rejected" && (
				<Alert tone="warning">
					Your receipt for the {planName(latest.plan)} plan was not accepted: {latest.rejectReason} You can send a new one.
				</Alert>
			)}

			{subscription.status === "expired" && (
				<Alert tone="info">
					Your paid period ended, so your store is on the Free plan now. Everything you added is kept; upgrade any time to
					get your premium tools back.
				</Alert>
			)}
			{subscription.status === "past_due" && (
				<Alert tone="warning">Your last payment didn&apos;t go through. Update your payment to keep your plan.</Alert>
			)}

			<div className="grid gap-4 lg:grid-cols-2">
				<Card>
					<CardHeader title="Current plan" />
					<div className="space-y-2 p-5">
						<div className="flex items-center gap-3">
							<p className="text-2xl font-semibold text-zinc-900">{plan.name}</p>
							<Badge tone={status.tone}>{status.badge}</Badge>
						</div>
						<p className="text-sm text-zinc-600">{priceLabel(plan)}</p>
						{status.line && <p className="text-sm text-zinc-500">{status.line}</p>}
						{onManual && plan.priceMonthly > 0 && payments.manual && (
							<Button variant="secondary" size="sm" className="mt-2" disabled={waiting} onClick={() => setManualFor(plan)}>
								Renew by bank transfer
							</Button>
						)}
						{onCard && subscription.canManage && (
							<Button variant="secondary" size="sm" className="mt-2" loading={busy === "portal"} onClick={manage}>
								Manage subscription
							</Button>
						)}
					</div>
				</Card>
				<Card>
					<CardHeader title="Usage" />
					<div className="space-y-4 p-5">
						<UsageBar label="Products" used={usage.products} max={plan.limits.maxProducts} />
						<p className="text-sm text-zinc-500">
							AI credits: {formatLimit(plan.limits.aiCredits)} per month
						</p>
					</div>
				</Card>
			</div>

			<section className="space-y-3">
				<div>
					<h2 className="text-base font-semibold text-zinc-900">Compare plans</h2>
					<p className="text-sm text-zinc-500">Your store keeps all its products and orders on every plan.</p>
				</div>
				{!payments.card && !payments.manual && (
					<Alert tone="info">Online plan payments are not set up yet. Until then, the platform admin can change your plan.</Alert>
				)}
				<div className="grid items-stretch gap-4 lg:grid-cols-3">
					{plans.map((p) => (
						<PlanColumn
							key={p.key}
							plan={p}
							current={plan}
							showTrial={!subscription.trialUsed && !onCard}
							action={actionFor(p)}
							second={payments.card && payments.manual && !onCard && p.priceMonthly > 0 ? bankAction(p) : null}
							busy={busy === p.key}
						/>
					))}
				</div>
			</section>

			{manualFor && (
				<ManualPaymentModal
					plan={manualFor}
					instructions={manual.instructions}
					onClose={() => setManualFor(null)}
					onSent={(next) => {
						setBilling(next);
						setManualFor(null);
						setNotice("Receipt sent. Your plan changes as soon as it is approved.");
					}}
				/>
			)}
		</div>
	);
}
