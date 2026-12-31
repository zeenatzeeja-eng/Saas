import {
	countOrdersByStatus,
	createManualOrder,
	getDelivery,
	getOrder,
	getPublicOrder,
	handleStripeEvent,
	abandonCardPayment,
	listOrders,
	listReturns,
	placeOrder,
	quoteCart,
	requestReturn,
	saveDelivery,
	updateOrderStatus,
	updateReturn,
} from "../services/orderService.js";
import {
	customerOrder as findCustomerOrder,
	customerOrders,
	listCustomers,
	loginCustomer,
	publicCustomer,
	registerCustomer,
} from "../services/customerService.js";
import { dismissAttempt, listAbandoned, markReminded, trackCheckout } from "../services/abandonedService.js";
import { getStripe } from "../services/stripe.js";
import { handlePlanEvent, isPlanEvent } from "../services/subscriptionService.js";
import { env } from "../config/env.js";
import { requestReset, resetPassword as applyReset } from "../services/passwordResetService.js";
import { RESET_SENT } from "./authControllers.js";
import { ORDER_STATUSES, RETURN_STATUSES } from "../models/Order.js";
import { AppError } from "../utils/AppError.js";
import {
	clearCustomerCookie,
	setCustomerCookie,
	signCustomerToken,
} from "../utils/token.js";

const slugOf = (req) => String(req.params.slug).toLowerCase();

function paging(req, max = 50) {
	const page = Math.max(1, Number(req.query.page) || 1);
	const limit = Math.min(max, Math.max(1, Number(req.query.limit) || 20));
	return { page, limit };
}

function deliveredAt(o) {
	return [...o.statusHistory].reverse().find((h) => h.status === "delivered")?.at ?? null;
}

// Order as the seller sees it.
export function sellerOrder(o) {
	return {
		id: String(o._id),
		orderNumber: o.orderNumber,
		source: o.source ?? "online",
		customer: o.customer,
		customerId: o.customerId ? String(o.customerId) : null,
		items: o.items.map((i) => ({
			productId: String(i.productId),
			variantId: i.variantId ? String(i.variantId) : null,
			variantTitle: i.variantTitle ?? null,
			name: i.name,
			sku: i.sku,
			image: i.image,
			price: i.price,
			quantity: i.quantity,
			lineTotal: i.lineTotal,
		})),
		itemsCount: o.items.reduce((n, i) => n + i.quantity, 0),
		subtotal: o.subtotal,
		discount: o.discount ?? 0,
		couponCode: o.coupon?.code ?? null,
		deliveryFee: o.deliveryFee,
		total: o.total,
		paymentMethod: o.paymentMethod,
		paymentStatus: o.paymentStatus,
		status: o.status,
		statusHistory: o.statusHistory,
		return: o.return ?? null,
		deliveredAt: deliveredAt(o),
		createdAt: o.createdAt,
	};
}

// Order as the shopper sees it (no internal ids or notes).
function shopperOrder(o, store) {
	const s = sellerOrder(o);
	const days = store?.returnDays ?? 7;
	const delivered = s.deliveredAt ? new Date(s.deliveredAt).getTime() : null;
	return {
		id: s.id,
		orderNumber: s.orderNumber,
		customer: s.customer,
		items: s.items,
		itemsCount: s.itemsCount,
		subtotal: s.subtotal,
		discount: s.discount,
		couponCode: s.couponCode,
		deliveryFee: s.deliveryFee,
		total: s.total,
		status: s.status,
		paymentMethod: s.paymentMethod,
		paymentStatus: s.paymentStatus,
		return: s.return
			? { status: s.return.status, reason: s.return.reason, refundAmount: s.return.refundAmount }
			: null,
		canReturn:
			s.status === "delivered" &&
			!s.return &&
			days > 0 &&
			delivered !== null &&
			Date.now() - delivered <= days * 24 * 60 * 60 * 1000,
		statusHistory: s.statusHistory.map((h) => ({ status: h.status, at: h.at })),
		createdAt: s.createdAt,
	};
}

// ---- Public (storefront) ----

export async function quote(req, res) {
	res.json(await quoteCart(slugOf(req), req.body.items, req.body.couponCode));
}

export async function checkout(req, res) {
	const { order, accessToken, cardPayment } = await placeOrder(slugOf(req), req.body, {
		customerId: req.customer?._id ?? null,
	});
	res.status(201).json({
		order: { id: String(order._id), orderNumber: order.orderNumber, total: order.total },
		accessToken,
		cardPayment,
	});
}

export async function publicOrder(req, res) {
	const order = await getPublicOrder(slugOf(req), req.params.id, req.query.token);
	res.json({ order: shopperOrder(order) });
}

export async function cancelCardPayment(req, res) {
	const order = await abandonCardPayment(slugOf(req), req.params.id, req.body?.token);
	res.json({ order: shopperOrder(order) });
}

export async function track(req, res) {
	await trackCheckout(slugOf(req), req.body);
	res.status(204).end();
}

// Stripe calls this with the raw body; the signature proves it is really Stripe.
export async function stripeWebhook(req, res) {
	if (!env.STRIPE_WEBHOOK_SECRET || !getStripe()) {
		throw new AppError(503, "Stripe webhooks are not configured");
	}
	let event;
	try {
		event = getStripe().webhooks.constructEvent(req.body, req.headers["stripe-signature"], env.STRIPE_WEBHOOK_SECRET);
	} catch {
		throw new AppError(400, "Invalid Stripe signature");
	}
	// One Stripe endpoint for both: plan subscriptions, and shoppers' card orders.
	if (isPlanEvent(event)) await handlePlanEvent(event);
	else await handleStripeEvent(event);
	res.json({ received: true });
}

// ---- Shopper account ----

export async function customerRegister(req, res) {
	const user = await registerCustomer(req.store, req.body);
	setCustomerCookie(res, req.store._id, signCustomerToken(user._id, req.store._id));
	res.status(201).json({ customer: publicCustomer(user) });
}

export async function customerLogin(req, res) {
	const user = await loginCustomer(req.store, req.body);
	setCustomerCookie(res, req.store._id, signCustomerToken(user._id, req.store._id));
	res.json({ customer: publicCustomer(user) });
}

export function customerLogout(req, res) {
	clearCustomerCookie(res, req.store._id);
	res.json({ message: "Logged out" });
}

export function customerMe(req, res) {
	res.json({ customer: req.customer ? publicCustomer(req.customer) : null });
}

export async function customerOrderList(req, res) {
	const { page, limit } = paging(req, 20);
	const { items, total } = await customerOrders(req.store, req.customer._id, { page, limit });
	res.json({ orders: items.map((o) => shopperOrder(o, req.store)), total, page, limit });
}

export async function customerOrderOne(req, res) {
	const order = await findCustomerOrder(req.store, req.customer._id, req.params.id);
	res.json({ order: shopperOrder(order, req.store) });
}

export async function customerReturn(req, res) {
	const order = await requestReturn(req.store, req.customer._id, req.params.id, req.body.reason);
	res.status(201).json({ order: shopperOrder(order, req.store) });
}

// ---- Seller (dashboard) ----

export async function list(req, res) {
	const { page, limit } = paging(req);
	const status = ORDER_STATUSES.includes(req.query.status) ? req.query.status : "";
	const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
	const [{ items, total }, counts] = await Promise.all([
		listOrders({ storeId: req.user.storeId, status, q, page, limit }),
		countOrdersByStatus(req.user.storeId),
	]);
	res.json({ orders: items.map(sellerOrder), total, page, limit, counts });
}

export async function getOne(req, res) {
	res.json({ order: sellerOrder(await getOrder(req.user.storeId, req.params.id)) });
}

export async function updateStatus(req, res) {
	const order = await updateOrderStatus(req.user.storeId, req.params.id, req.body);
	res.json({ order: sellerOrder(order) });
}

export async function createManual(req, res) {
	const order = await createManualOrder(req.user.storeId, req.body);
	res.status(201).json({ order: sellerOrder(order) });
}

export async function returnsList(req, res) {
	const { page, limit } = paging(req);
	const status = RETURN_STATUSES.includes(req.query.status) ? req.query.status : "";
	const { items, total } = await listReturns({ storeId: req.user.storeId, status, page, limit });
	res.json({ orders: items.map(sellerOrder), total, page, limit });
}

export async function returnUpdate(req, res) {
	const order = await updateReturn(req.user.storeId, req.params.id, req.body);
	res.json({ order: sellerOrder(order) });
}

export async function abandonedList(req, res) {
	const { page, limit } = paging(req);
	const { items, total, value } = await listAbandoned({ storeId: req.user.storeId, page, limit });
	res.json({
		carts: items.map((a) => ({
			id: String(a._id),
			customer: a.customer,
			items: a.items,
			subtotal: a.subtotal,
			remindedAt: a.remindedAt,
			updatedAt: a.updatedAt,
		})),
		total,
		value,
		page,
		limit,
	});
}

export async function abandonedReminded(req, res) {
	const a = await markReminded(req.user.storeId, req.params.id);
	res.json({ remindedAt: a.remindedAt });
}

export async function abandonedDismiss(req, res) {
	await dismissAttempt(req.user.storeId, req.params.id);
	res.status(204).end();
}

export async function customersList(req, res) {
	const { page, limit } = paging(req);
	const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
	const { items, total } = await listCustomers({ storeId: req.user.storeId, q, page, limit });
	res.json({ customers: items, total, page, limit });
}

export async function getDeliveryHandler(req, res) {
	res.json({ delivery: await getDelivery(req.user.storeId) });
}

export async function saveDeliveryHandler(req, res) {
	res.json({ delivery: await saveDelivery(req.user.storeId, req.body) });
}

// Shopper password reset: accounts are per store, so the scope and link are store-specific.
export async function customerForgot(req, res) {
	const store = req.store;
	await requestReset({
		email: req.body.email,
		scope: `store:${store._id}`,
		brand: store.name,
		buildUrl: (token) => `${env.STOREFRONT_URL.replace(/\/$/, "")}/${store.slug}/account/reset-password?token=${token}`,
	});
	res.json({ message: RESET_SENT });
}

export async function customerReset(req, res) {
	await applyReset({ token: req.body.token, password: req.body.password, scope: `store:${req.store._id}` });
	res.json({ message: "Your password has been changed. Please log in." });
}
