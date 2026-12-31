"use client";

import { Button } from "@/components/ui";
import { Icon } from "@/features/shell/Icons";
import { usePlan } from "./usePlan";

export const BILLING_HREF = "/dashboard/billing";

// Shows its content when the plan includes `feature`; otherwise a lock box with an
// Upgrade button, so sellers see what they are missing instead of a hidden feature.
export function Locked({ feature, title, children }) {
	const { plan, loading, can } = usePlan();
	if (loading) return null;
	if (can(feature)) return children;
	return (
		<div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-5 sm:flex-row sm:items-center sm:justify-between">
			<div className="flex items-start gap-3">
				<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
					<Icon name="lock" className="h-4 w-4" />
				</span>
				<div>
					<p className="text-sm font-semibold text-zinc-900">{title}</p>
					<p className="text-xs text-zinc-500">Not included in your {plan.name} plan. Upgrade to unlock it.</p>
				</div>
			</div>
			<Button href={BILLING_HREF} size="sm">
				See plans
			</Button>
		</div>
	);
}

const PLAN_NAMES = { pro: "Pro", business: "Business" };

// For errors like "Your plan allows up to 20 products": the message plus an Upgrade button.
// Pass the AppError from apiFetch; anything that isn't a plan lock shows as a plain error.
export function PlanErrorMessage({ error }) {
	if (!error) return null;
	const message = typeof error === "string" ? error : error.message;
	const isPlanLock = error.code === "PLAN_LIMIT" || error.code === "PLAN_REQUIRED";
	return (
		<div
			role="alert"
			className="flex flex-col items-start gap-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
		>
			<span>{message}</span>
			{isPlanLock && (
				<Button href={BILLING_HREF} size="sm">
					{PLAN_NAMES[error.requiredPlan] ? `Upgrade to ${PLAN_NAMES[error.requiredPlan]}` : "See plans"}
				</Button>
			)}
		</div>
	);
}
