"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Card, CardHeader, Checkbox, Field, Input, LoadingBlock, PageHeader, Switch } from "@/components/ui";
import { prepareImage } from "@/lib/prepareImage";
import {
	getDelivery,
	getSettings,
	removeLogo,
	saveBranding,
	saveDelivery,
	saveSettings,
	saveTracking,
	uploadLogo,
} from "@/features/orders/ordersApi";
import { Locked, PlanErrorMessage } from "@/features/billing/Locked";
import { PLATFORM_NAME } from "@/lib/brand";

// Rs text <-> paisa
const toRs = (paisa) => (paisa === null || paisa === undefined ? "" : String(paisa / 100));
function toPaisa(text) {
	const n = Number(text);
	return text.trim() !== "" && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

function DeliverySettings() {
	const [fee, setFee] = useState("");
	const [freeEnabled, setFreeEnabled] = useState(false);
	const [freeOver, setFreeOver] = useState("");
	const [loaded, setLoaded] = useState(false);
	const [saving, setSaving] = useState(false);
	const [notice, setNotice] = useState("");
	const [error, setError] = useState("");

	useEffect(() => {
		let cancelled = false;
		getDelivery()
			.then(({ delivery }) => {
				if (cancelled) return;
				setFee(toRs(delivery.fee));
				setFreeEnabled(delivery.freeOver !== null);
				setFreeOver(toRs(delivery.freeOver));
				setLoaded(true);
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	async function handleSave(e) {
		e.preventDefault();
		const feePaisa = toPaisa(fee || "0");
		const freePaisa = freeEnabled ? toPaisa(freeOver) : null;
		if (feePaisa === null) return setError("Delivery charge must be 0 or more");
		if (freeEnabled && freePaisa === null) return setError("Enter the order amount for free delivery");
		setSaving(true);
		setError("");
		setNotice("");
		try {
			await saveDelivery({ fee: feePaisa, freeOver: freePaisa });
			setNotice("Delivery settings saved");
		} catch (err) {
			setError(err.message);
		} finally {
			setSaving(false);
		}
	}

	return (
		<Card>
			<CardHeader title="Delivery charges" description="Added to every order at checkout." />
			{!loaded && !error ? (
				<div className="p-5">
					<LoadingBlock />
				</div>
			) : (
				<form onSubmit={handleSave} className="space-y-5 p-5">
					<Alert tone="success" onDismiss={() => setNotice("")}>
						{notice}
					</Alert>
					<Alert tone="error">{error}</Alert>
					<Field label="Delivery charge (Rs)" htmlFor="fee" hint="Use 0 for free delivery on every order.">
						<Input id="fee" type="number" min={0} step="1" value={fee} onChange={(e) => setFee(e.target.value)} className="max-w-48" placeholder="250" />
					</Field>
					<Checkbox
						label="Free delivery on bigger orders"
						description="Customers see how much more to add for free delivery."
						checked={freeEnabled}
						onChange={(e) => setFreeEnabled(e.target.checked)}
					/>
					{freeEnabled && (
						<Field label="Free delivery when the order is at least (Rs)" htmlFor="free-over">
							<Input id="free-over" type="number" min={0} step="1" value={freeOver} onChange={(e) => setFreeOver(e.target.value)} className="max-w-48" placeholder="3000" />
						</Field>
					)}
					<Button type="submit" loading={saving}>
						Save delivery settings
					</Button>
				</form>
			)}
		</Card>
	);
}

const PHONE_HINT = "e.g. 03001234567";

function StoreSettings() {
	const [form, setForm] = useState(null);
	const [stripeAvailable, setStripeAvailable] = useState(false);
	const [logo, setLogo] = useState(null);
	const [saving, setSaving] = useState(false);
	const [logoBusy, setLogoBusy] = useState(false);
	const [notice, setNotice] = useState("");
	const [error, setError] = useState("");

	function load(settings) {
		setForm({
			name: settings.name,
			contact: settings.contact,
			payments: settings.payments,
			returnDays: String(settings.returnDays),
		});
		setLogo(settings.logo);
		setStripeAvailable(settings.stripeAvailable);
	}

	useEffect(() => {
		let cancelled = false;
		getSettings()
			.then((d) => !cancelled && load(d.settings))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, []);

	const setContact = (k) => (e) => setForm((f) => ({ ...f, contact: { ...f.contact, [k]: e.target.value } }));
	const setPayment = (k) => (v) => setForm((f) => ({ ...f, payments: { ...f.payments, [k]: v } }));

	async function handleSave(e) {
		e.preventDefault();
		setSaving(true);
		setError("");
		setNotice("");
		try {
			const d = await saveSettings({ ...form, returnDays: Number(form.returnDays || 0) });
			load(d.settings);
			setNotice("Settings saved");
		} catch (err) {
			setError(err.message);
		} finally {
			setSaving(false);
		}
	}

	async function onLogo(e) {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		setLogoBusy(true);
		setError("");
		try {
			const d = await uploadLogo(await prepareImage(file, { maxSide: 1000 }));
			setLogo(d.settings.logo);
			setNotice("Logo updated");
		} catch (err) {
			setError(err.message);
		} finally {
			setLogoBusy(false);
		}
	}

	async function onRemoveLogo() {
		setLogoBusy(true);
		try {
			const d = await removeLogo();
			setLogo(d.settings.logo);
		} catch (err) {
			setError(err.message);
		} finally {
			setLogoBusy(false);
		}
	}

	if (!form) {
		return (
			<Card className="p-5">
				<Alert tone="error">{error}</Alert>
				{!error && <LoadingBlock />}
			</Card>
		);
	}

	return (
		<form onSubmit={handleSave} className="space-y-6">
			<Alert tone="success" onDismiss={() => setNotice("")}>{notice}</Alert>
			<Alert tone="error">{error}</Alert>

			<Card>
				<CardHeader title="Store details" description="Shown in your store footer, on invoices and to customers." />
				<div className="space-y-5 p-5">
					<div className="flex items-center gap-4">
						<div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-zinc-100 ring-1 ring-zinc-200">
							{logo ? (
								// eslint-disable-next-line @next/next/no-img-element
								<img src={logo} alt="Store logo" className="h-full w-full object-contain" />
							) : (
								<span className="text-xl font-semibold text-zinc-400">{form.name.charAt(0)}</span>
							)}
						</div>
						<div className="flex flex-wrap gap-2">
							<label className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium shadow-sm hover:bg-zinc-50">
								{logoBusy ? "Uploading..." : logo ? "Change logo" : "Upload logo"}
								<input type="file" accept="image/jpeg,image/png,image/webp" onChange={onLogo} className="sr-only" disabled={logoBusy} />
							</label>
							{logo && (
								<Button size="sm" variant="ghost" onClick={onRemoveLogo} disabled={logoBusy}>
									Remove
								</Button>
							)}
						</div>
					</div>
					<Field label="Store name" htmlFor="s-name">
						<Input id="s-name" required minLength={2} maxLength={80} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
					</Field>
					<div className="grid gap-4 sm:grid-cols-2">
						<Field label="Phone" htmlFor="s-phone" optional hint={PHONE_HINT}>
							<Input id="s-phone" value={form.contact.phone} onChange={setContact("phone")} />
						</Field>
						<Field label="WhatsApp number" htmlFor="s-wa" optional hint="Shows a WhatsApp chat button on your store.">
							<Input id="s-wa" value={form.contact.whatsapp} onChange={setContact("whatsapp")} />
						</Field>
						<Field label="Email" htmlFor="s-email" optional>
							<Input id="s-email" type="email" value={form.contact.email} onChange={setContact("email")} />
						</Field>
						<Field label="City" htmlFor="s-city" optional>
							<Input id="s-city" value={form.contact.city} onChange={setContact("city")} />
						</Field>
					</div>
					<Field label="Address" htmlFor="s-address" optional>
						<Input id="s-address" value={form.contact.address} onChange={setContact("address")} />
					</Field>
				</div>
			</Card>

			<Card>
				<CardHeader title="Payment methods" description="What customers can choose at checkout." />
				<div className="space-y-5 p-5">
					<Switch
						label="Cash on delivery"
						description="Customer pays in cash when the order arrives."
						checked={form.payments.cod}
						onChange={setPayment("cod")}
					/>
					<Switch
						label="Card payments (Stripe)"
						description={
							stripeAvailable
								? "Customers pay by card on Stripe's secure page. Test mode: use card 4242 4242 4242 4242."
								: "Add STRIPE_SECRET_KEY to the backend .env to turn this on."
						}
						checked={form.payments.card}
						onChange={setPayment("card")}
						disabled={!stripeAvailable}
					/>
				</div>
			</Card>

			<Card>
				<CardHeader title="Returns" description="Customers can request a return from their account after delivery." />
				<div className="p-5">
					<Field label="Return window (days)" htmlFor="s-returns" hint="0 turns returns off.">
						<Input id="s-returns" type="number" min={0} max={60} value={form.returnDays} onChange={(e) => setForm((f) => ({ ...f, returnDays: e.target.value }))} className="max-w-32" />
					</Field>
				</div>
			</Card>

			<div className="flex justify-end">
				<Button type="submit" loading={saving}>
					Save settings
				</Button>
			</div>
		</form>
	);
}

// Pro / Business settings. Locked boxes show for other plans (the server checks too).
function PremiumSettings() {
	const [branding, setBranding] = useState(null);
	const [tracking, setTracking] = useState(null);
	const [busy, setBusy] = useState("");
	const [notice, setNotice] = useState("");
	const [error, setError] = useState(null);

	useEffect(() => {
		let cancelled = false;
		getSettings()
			.then((d) => {
				if (cancelled) return;
				setBranding(d.settings.branding);
				setTracking(d.settings.tracking);
			})
			.catch((err) => !cancelled && setError(err));
		return () => {
			cancelled = true;
		};
	}, []);

	async function toggleBadge(hidePoweredBy) {
		setBusy("branding");
		setError(null);
		try {
			const d = await saveBranding({ hidePoweredBy });
			setBranding(d.settings.branding);
			setNotice(hidePoweredBy ? "The badge is hidden on your store" : "The badge shows on your store again");
		} catch (err) {
			setError(err);
		} finally {
			setBusy("");
		}
	}

	async function saveIds(e) {
		e.preventDefault();
		setBusy("tracking");
		setError(null);
		try {
			const d = await saveTracking(tracking);
			setTracking(d.settings.tracking);
			setNotice("Tracking saved. It works on your live store pages.");
		} catch (err) {
			setError(err);
		} finally {
			setBusy("");
		}
	}

	if (!branding || !tracking) return error ? <Alert tone="error">{error.message}</Alert> : null;
	return (
		<div className="space-y-6">
			<Alert tone="success" onDismiss={() => setNotice("")}>
				{notice}
			</Alert>
			<PlanErrorMessage error={error} />
			<Locked feature="removeBranding" title={`Remove the "Powered by ${PLATFORM_NAME}" badge`}>
				<Card>
					<CardHeader title="Branding" description="Your store footer, with or without our badge." />
					<div className="p-5">
						<Switch
							label={`Hide "Powered by ${PLATFORM_NAME}"`}
							description="Your store then shows only your own name in the footer."
							checked={branding.hidePoweredBy}
							disabled={busy === "branding"}
							onChange={toggleBadge}
						/>
					</div>
				</Card>
			</Locked>
			<Locked feature="tracking" title="Facebook Pixel and Google Analytics">
				<Card>
					<CardHeader
						title="Tracking"
						description="See visits from your ads. Paste only the ID; your store adds the tracking code for you."
					/>
					<form onSubmit={saveIds} className="space-y-4 p-5">
						<Field label="Facebook (Meta) Pixel ID" htmlFor="trk-pixel" optional hint="Digits only, from Meta Events Manager, e.g. 123456789012345.">
							<Input
								id="trk-pixel"
								inputMode="numeric"
								value={tracking.metaPixelId}
								onChange={(e) => setTracking((t) => ({ ...t, metaPixelId: e.target.value.trim() }))}
							/>
						</Field>
						<Field label="Google Analytics measurement ID" htmlFor="trk-ga" optional hint="Starts with G-, from your GA4 data stream, e.g. G-ABC123XYZ9.">
							<Input
								id="trk-ga"
								value={tracking.gaMeasurementId}
								onChange={(e) => setTracking((t) => ({ ...t, gaMeasurementId: e.target.value.trim() }))}
							/>
						</Field>
						<Button type="submit" size="sm" loading={busy === "tracking"}>
							Save tracking
						</Button>
					</form>
				</Card>
			</Locked>
		</div>
	);
}

export function SettingsPage() {
	return (
		<div>
			<PageHeader title="Settings" description="Your store details, payments, returns and delivery." />
			<div className="max-w-3xl space-y-6">
				<StoreSettings />
				<DeliverySettings />
				<PremiumSettings />
			</div>
		</div>
	);
}
