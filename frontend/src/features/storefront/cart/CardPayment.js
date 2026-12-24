"use client";

import { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { CheckoutElementsProvider, PaymentElement, useCheckoutElements } from "@stripe/react-stripe-js/checkout";
import { formatPrice } from "../format";
import { sf } from "../sfClasses";

// Stripe.js is loaded once per key, only when a shopper pays by card.
const stripeByKey = new Map();
function stripeFor(key) {
	if (!stripeByKey.has(key)) stripeByKey.set(key, loadStripe(key));
	return stripeByKey.get(key);
}

// The card form lives in Stripe's iframe, so it can't read our CSS variables.
// Turn the store's theme colours into real values Stripe understands.
function storeAppearance(el) {
	const root = el?.closest("[style]") ?? document.body;
	const probe = document.createElement("span");
	root.appendChild(probe);
	const read = (cssVar, prop = "color") => {
		probe.style[prop] = `var(${cssVar})`;
		const value = getComputedStyle(probe)[prop];
		probe.style[prop] = "";
		return value;
	};
	const appearance = {
		theme: "stripe",
		variables: {
			colorPrimary: read("--sf-primary"),
			colorText: read("--sf-text"),
			colorBackground: read("--sf-bg", "backgroundColor"),
			colorDanger: "#dc2626",
			borderRadius: read("--sf-radius", "borderTopLeftRadius") || "6px",
			fontFamily: getComputedStyle(root).fontFamily,
		},
	};
	probe.remove();
	return appearance;
}

function PayForm({ total, onPaid, onCancel }) {
	const result = useCheckoutElements();
	const [paying, setPaying] = useState(false);
	const [error, setError] = useState("");

	if (result.type === "error") {
		return (
			<p role="alert" className="rounded-[var(--sf-radius)] bg-red-50 px-3 py-2 text-sm text-red-700">
				Card payment could not load: {result.error.message}
			</p>
		);
	}

	async function pay() {
		if (result.type !== "success" || paying) return;
		setPaying(true);
		setError("");
		try {
			// "if_required": cards pay right here; only a bank check (3-D Secure) opens another page.
			// The return URL is set on the server's session; passing it here again makes Stripe throw.
			const done = await result.checkout.confirm({ redirect: "if_required" });
			if (done.type === "success") {
				onPaid();
				return;
			}
			setError(done.error?.message || "Payment failed. Please check your card details.");
		} catch (err) {
			setError(err?.message || "Payment could not be completed. Please try again.");
		}
		setPaying(false);
	}

	return (
		<div className="space-y-4">
			<PaymentElement options={{ layout: "tabs" }} />
			{error && (
				<p role="alert" className="rounded-[var(--sf-radius)] bg-red-50 px-3 py-2 text-sm text-red-700">
					{error}
				</p>
			)}
			<button type="button" onClick={pay} disabled={result.type !== "success" || paying} className={`${sf.button} w-full py-4`}>
				{paying ? "Processing payment..." : result.type === "loading" ? "Loading card form..." : `Pay ${formatPrice(total)}`}
			</button>
			<button type="button" onClick={onCancel} disabled={paying} className={`block w-full text-center text-sm ${sf.muted} ${sf.link}`}>
				← Change details or payment method
			</button>
		</div>
	);
}

// Card form shown inside the store's own checkout page (Stripe Payment Element).
export function CardPayment({ clientSecret, publishableKey, total, orderNumber, onPaid, onCancel }) {
	const [appearance, setAppearance] = useState(null);

	if (!publishableKey) {
		return (
			<p role="alert" className="rounded-[var(--sf-radius)] bg-red-50 px-3 py-2 text-sm text-red-700">
				Card payment is not set up yet. Please choose cash on delivery.
			</p>
		);
	}

	return (
		<section className="space-y-4">
			<div>
				<h2 className={`${sf.heading} text-lg font-semibold`}>Pay by card</h2>
				<p className={`mt-1 text-sm ${sf.muted}`}>
					Order #{orderNumber} is reserved for you. Enter your card to finish. Test card: 4242 4242 4242 4242, any future date, any CVC.
				</p>
			</div>
			{/* Measure the theme first, then mount Stripe with matching colours. */}
			<div ref={(el) => el && !appearance && setAppearance(storeAppearance(el))} className={`rounded-[var(--sf-radius)] border p-4 sm:p-5 ${sf.border}`}>
				{appearance && (
					<CheckoutElementsProvider stripe={stripeFor(publishableKey)} options={{ clientSecret, elementsOptions: { appearance } }}>
						<PayForm total={total} onPaid={onPaid} onCancel={onCancel} />
					</CheckoutElementsProvider>
				)}
			</div>
			<p className={`flex items-center gap-1.5 text-xs ${sf.muted}`}>
				<svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
					<rect x="4" y="11" width="16" height="10" rx="2" />
					<path d="M8 11V7a4 4 0 0 1 8 0v4" />
				</svg>
				Payments are encrypted and processed by Stripe. We never see or store your card number.
			</p>
		</section>
	);
}
