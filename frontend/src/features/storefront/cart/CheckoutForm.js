"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCart } from "./CartProvider";
import { useCartQuote } from "./useCartQuote";
import { cancelCardPayment, placeOrder, trackCheckout } from "./cartApi";
import { useCustomer } from "../account/CustomerProvider";
import { OrderSummary } from "./CartView";
import { CardPayment } from "./CardPayment";
import { formatPrice } from "../format";
import { sf } from "../sfClasses";

const SAVED_KEY = "checkout:customer";

// One random id per cart, so the store can follow up if checkout is abandoned.
function cartTokenFor(slug, reset = false) {
	const key = `cartToken:${slug}`;
	let token = reset ? null : localStorage.getItem(key);
	if (!token) {
		const bytes = crypto.getRandomValues(new Uint8Array(16));
		token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
		localStorage.setItem(key, token);
	}
	return token;
}

const validPhone = (v) => /^\+?\d{10,15}$/.test(v.replace(/[\s\-()]/g, ""));
const validEmail = (v) => /^\S+@\S+\.\S+$/.test(v.trim());
const EMPTY = { name: "", phone: "", email: "", address: "", city: "", notes: "" };

const inputClass =
	"w-full rounded-[var(--sf-btn-radius)] border border-[var(--sf-border)] bg-[var(--sf-bg)] px-4 py-3 text-sm outline-none focus:border-[var(--sf-primary)] focus:ring-2 focus:ring-[var(--sf-primary)]/20";

function Field({ label, id, error, optional, children }) {
	return (
		<div className="space-y-1.5">
			<label htmlFor={id} className="block text-sm font-medium">
				{label}
				{optional && <span className={`ml-1 font-normal ${sf.muted}`}>(optional)</span>}
			</label>
			{children}
			{error && <p className="text-xs text-red-600">{error}</p>}
		</div>
	);
}

// Same rules as the backend, checked here first for quick feedback.
function validate(c, payment) {
	const errors = {};
	if (c.name.trim().length < 2) errors.name = "Enter your full name";
	if (!/^\+?\d{10,15}$/.test(c.phone.replace(/[\s\-()]/g, ""))) {
		errors.phone = "Enter a valid phone number, e.g. 03001234567";
	}
	if (c.email.trim() && !/^\S+@\S+\.\S+$/.test(c.email.trim())) errors.email = "Enter a valid email";
	else if (payment === "card" && !c.email.trim()) errors.email = "Enter your email to pay by card (your receipt is sent there)";
	if (c.address.trim().length < 5) errors.address = "Enter your full address";
	if (c.city.trim().length < 2) errors.city = "Enter your city";
	return errors;
}

export function CheckoutForm({ slug }) {
	const router = useRouter();
	const params = useSearchParams();
	const { items, ready, clear } = useCart();
	const { customer: account } = useCustomer();
	const [payment, setPayment] = useState("cod");
	const [notice, setNotice] = useState("");
	const [couponInput, setCouponInput] = useState("");
	const [couponCode, setCouponCode] = useState("");
	const { quote, error: quoteError } = useCartQuote(slug, couponCode);
	const [customer, setCustomer] = useState(EMPTY);
	const [errors, setErrors] = useState({});
	const [error, setError] = useState("");
	const [placing, setPlacing] = useState(false);
	// Card step: the order is saved and the card form is shown on this page.
	const [card, setCard] = useState(null);

	// Returning customers: fill in details from their last order on this device.
	useEffect(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null");
			// eslint-disable-next-line react-hooks/set-state-in-effect
			if (saved) setCustomer({ ...EMPTY, ...saved, notes: "" });
		} catch {
			/* ignore broken saved data */
		}
	}, []);

	// Logged-in shopper: fill name and email if empty.
	useEffect(() => {
		if (!account) return;
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setCustomer((c) => ({ ...c, name: c.name || account.name, email: c.email || account.email }));
	}, [account]);

	// Back from Stripe without paying: release that order's stock, keep the cart.
	const cancelledId = params.get("cancelled");
	const cancelToken = params.get("token");
	useEffect(() => {
		if (!cancelledId || !cancelToken) return;
		cancelCardPayment(slug, cancelledId, cancelToken).catch(() => {});
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setNotice("Card payment was cancelled. Your cart is still here — you can try again or choose cash on delivery.");
		router.replace(`/${slug}/checkout`);
	}, [cancelledId, cancelToken, slug, router]);

	// Default to an available payment method.
	const payments = quote?.payments;
	useEffect(() => {
		if (payments && !payments[payment]) {
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setPayment(payments.cod ? "cod" : "card");
		}
	}, [payments, payment]);

	// Save the cart for abandoned-cart follow-up once a phone or email is typed.
	const trackKey = JSON.stringify([customer.name, customer.phone, customer.email, items.map((i) => [i.key, i.quantity])]);
	useEffect(() => {
		if (!ready || items.length === 0) return;
		if (!validPhone(customer.phone) && !validEmail(customer.email)) return;
		const id = setTimeout(() => {
			trackCheckout(slug, {
				cartToken: cartTokenFor(slug),
				items: items.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity })),
				customer: { name: customer.name, phone: customer.phone, email: customer.email },
			}).catch(() => {});
		}, 1200);
		return () => clearTimeout(id);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [trackKey, ready, slug]);

	const set = (field) => (e) => setCustomer((c) => ({ ...c, [field]: e.target.value }));

	async function handleSubmit(e) {
		e.preventDefault();
		if (placing) return;
		const found = validate(customer, payment);
		setErrors(found);
		if (Object.keys(found).length) return;
		setPlacing(true);
		setError("");
		try {
			const { order, accessToken, cardPayment } = await placeOrder(slug, {
				items: items.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity })),
				customer,
				paymentMethod: payment,
				couponCode: quote?.coupon?.valid ? couponCode : undefined,
				cartToken: cartTokenFor(slug),
			});
			const { notes: _notes, ...toSave } = customer;
			localStorage.setItem(SAVED_KEY, JSON.stringify(toSave));
			if (cardPayment) {
				// Card: show the card form here. The cart is kept until payment succeeds.
				setCard({ ...cardPayment, order, accessToken });
				setPlacing(false);
				window.scrollTo({ top: 0, behavior: "smooth" });
				return;
			}
			cartTokenFor(slug, true);
			clear();
			router.replace(`/${slug}/orders/${order.id}?token=${accessToken}`);
		} catch (err) {
			setError(err.status ? err.message : "Could not reach the store. Please try again.");
			setPlacing(false);
		}
	}

	const orderPage = (o, token) => `/${slug}/orders/${o.id}?token=${token}`;

	function cardPaid() {
		cartTokenFor(slug, true);
		clear();
		router.replace(`${orderPage(card.order, card.accessToken)}&paid=1`);
	}

	// Back to the form: release the reserved stock and close the Stripe session.
	async function leaveCard() {
		const { order, accessToken } = card;
		setCard(null);
		await cancelCardPayment(slug, order.id, accessToken).catch(() => {});
	}

	if (ready && items.length === 0 && !placing && !card) {
		return (
			<div className="py-24 text-center">
				<h1 className={`${sf.heading} text-3xl font-semibold`}>Your cart is empty</h1>
				<Link href={`/${slug}`} className={`${sf.button} mt-8`}>
					Continue shopping
				</Link>
			</div>
		);
	}

	return (
		<form onSubmit={handleSubmit} noValidate className="grid gap-10 lg:grid-cols-[1fr_380px]">
			<div className="space-y-8">
				<div>
					<Link href={`/${slug}/cart`} className={`text-sm ${sf.muted} ${sf.link}`}>
						← Back to cart
					</Link>
					<h1 className={`${sf.heading} mt-2 text-3xl font-semibold sm:text-4xl`}>Checkout</h1>
					{!account && (
						<p className={`mt-2 text-sm ${sf.muted}`}>
							Have an account?{" "}
							<Link href={`/${slug}/account/login?next=/${slug}/checkout`} className="font-medium text-[var(--sf-text)] underline underline-offset-4">
								Log in
							</Link>{" "}
							to track this order in your account.
						</p>
					)}
					{notice && (
						<p role="status" className="mt-4 rounded-[var(--sf-radius)] bg-[var(--sf-surface)] px-4 py-3 text-sm">
							{notice}
						</p>
					)}
				</div>

				{card ? (
					<CardPayment
						clientSecret={card.clientSecret}
						publishableKey={card.publishableKey}
						total={card.order.total}
						orderNumber={card.order.orderNumber}
						returnUrl={`${window.location.origin}${orderPage(card.order, card.accessToken)}&paid=1`}
						onPaid={cardPaid}
						onCancel={leaveCard}
					/>
				) : (
				<>
				<section className="space-y-4">
					<h2 className={`${sf.heading} text-lg font-semibold`}>Contact</h2>
					<div className="grid gap-4 sm:grid-cols-2">
						<Field label="Full name" id="co-name" error={errors.name}>
							<input id="co-name" autoComplete="name" value={customer.name} onChange={set("name")} className={inputClass} />
						</Field>
						<Field label="Phone number" id="co-phone" error={errors.phone}>
							<input id="co-phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="03001234567" value={customer.phone} onChange={set("phone")} className={inputClass} />
						</Field>
					</div>
					<Field label="Email" id="co-email" optional={payment !== "card"} error={errors.email}>
						<input id="co-email" type="email" autoComplete="email" value={customer.email} onChange={set("email")} className={inputClass} />
					</Field>
				</section>

				<section className="space-y-4">
					<h2 className={`${sf.heading} text-lg font-semibold`}>Delivery address</h2>
					<Field label="Address" id="co-address" error={errors.address}>
						<input id="co-address" autoComplete="street-address" placeholder="House, street, area" value={customer.address} onChange={set("address")} className={inputClass} maxLength={200} />
					</Field>
					<Field label="City" id="co-city" error={errors.city}>
						<input id="co-city" autoComplete="address-level2" value={customer.city} onChange={set("city")} className={inputClass} maxLength={60} />
					</Field>
					<Field label="Order notes" id="co-notes" optional>
						<textarea id="co-notes" rows={3} maxLength={300} placeholder="Landmark, best time to deliver..." value={customer.notes} onChange={set("notes")} className={inputClass} />
					</Field>
				</section>

				<section className="space-y-3">
					<h2 className={`${sf.heading} text-lg font-semibold`}>Payment</h2>
					<div role="radiogroup" aria-label="Payment method" className="space-y-3">
						{[
							{ key: "cod", title: "Cash on Delivery", text: "Pay in cash when your order arrives." },
							{ key: "card", title: "Credit / debit card", text: "Visa, Mastercard and more. Pay securely on this page." },
						]
							.filter((m) => !payments || payments[m.key])
							.map((m) => {
								const on = payment === m.key;
								return (
									<button
										key={m.key}
										type="button"
										role="radio"
										aria-checked={on}
										onClick={() => setPayment(m.key)}
										className={`flex w-full items-center gap-3 rounded-[var(--sf-radius)] p-4 text-left ${on ? "border-2 border-[var(--sf-primary)]" : "border border-[var(--sf-border)]"}`}
									>
										<span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-[var(--sf-primary)]" : "border-[var(--sf-border)]"}`}>
											{on && <span className="h-2.5 w-2.5 rounded-full bg-[var(--sf-primary)]" />}
										</span>
										<span>
											<span className="block text-sm font-medium">{m.title}</span>
											<span className={`block text-xs ${sf.muted}`}>{m.text}</span>
										</span>
									</button>
								);
							})}
					</div>
				</section>
				</>
				)}
			</div>

			<div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
				{quote ? (
					<OrderSummary quote={quote} paymentLabel={payment === "card" ? "Card (Stripe)" : "Cash on Delivery"}>
						<ul className={`space-y-3 border-t pt-4 text-sm ${sf.border}`}>
							{quote.items.map((l) => (
								<li key={`${l.productId}:${l.variantId ?? ""}`} className="flex justify-between gap-3">
									<span className="min-w-0 truncate">
										{l.name}
										{l.variantTitle ? ` (${l.variantTitle})` : ""} <span className={sf.muted}>× {l.quantity}</span>
									</span>
									<span className="shrink-0">{formatPrice(l.lineTotal)}</span>
								</li>
							))}
						</ul>
						{!card && (
						<div className={`space-y-2 border-t pt-4 ${sf.border}`}>
							{couponCode && quote.coupon?.valid ? (
								<div className="flex items-center justify-between rounded-[var(--sf-btn-radius)] bg-[var(--sf-surface)] px-3 py-2 text-sm">
									<span>
										Code <strong>{quote.coupon.code}</strong> applied
									</span>
									<button
										type="button"
										onClick={() => {
											setCouponCode("");
											setCouponInput("");
										}}
										className={`text-xs ${sf.link}`}
									>
										Remove
									</button>
								</div>
							) : (
								<div className="flex gap-2">
									<input
										value={couponInput}
										onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
										placeholder="Discount code"
										aria-label="Discount code"
										maxLength={30}
										className={`${inputClass} py-2 font-mono uppercase`}
									/>
									<button
										type="button"
										onClick={() => setCouponCode(couponInput.trim())}
										disabled={!couponInput.trim()}
										className={`${sf.button} px-4 py-2`}
									>
										Apply
									</button>
								</div>
							)}
							{couponCode && quote.coupon && !quote.coupon.valid && (
								<p className="text-xs text-red-600">{quote.coupon.message}</p>
							)}
						</div>
						)}
						{quote.problems.length > 0 && (
							<p className="text-sm text-red-600">
								{quote.problems[0].message}.{" "}
								<Link href={`/${slug}/cart`} className="underline">
									Update your cart
								</Link>
							</p>
						)}
						{(error || quoteError) && (
							<p role="alert" className="rounded-[var(--sf-radius)] bg-red-50 px-3 py-2 text-sm text-red-700">
								{error || quoteError}
							</p>
						)}
						{!card && (
						<button
							type="submit"
							disabled={placing || quote.problems.length > 0}
							className={`${sf.button} w-full py-4`}
						>
							{placing
								? payment === "card"
									? "Preparing card payment..."
									: "Placing order..."
								: payment === "card"
									? `Continue to card payment · ${formatPrice(quote.total)}`
									: `Place order · ${formatPrice(quote.total)}`}
						</button>
						)}
					</OrderSummary>
				) : (
					<div className={`h-72 animate-pulse rounded-[var(--sf-radius)] ${sf.surface}`} />
				)}
			</div>
		</form>
	);
}
