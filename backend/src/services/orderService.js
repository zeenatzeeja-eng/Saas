import { Buffer } from "node:buffer";
import { randomBytes, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { Store } from "../models/Store.js";
import { CheckoutAttempt } from "../models/CheckoutAttempt.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../config/logger.js";
import { env } from "../config/env.js";
import { getStripe, stripeEnabled } from "./stripe.js";
import { evaluateCoupon, releaseCoupon, useCoupon } from "./couponService.js";

// Which status can follow which. "delivered" and "cancelled" are final;
// "awaiting_payment" is only changed by Stripe (paid -> pending, expired -> cancelled).
const NEXT_STATUS = {
	awaiting_payment: [],
	pending: ["accepted", "cancelled"],
	accepted: ["shipped", "cancelled"],
	shipped: ["delivered", "cancelled"],
	delivered: [],
	cancelled: [],
};

// Stripe Checkout sessions live 30 minutes (Stripe's minimum).
const CARD_SESSION_MINUTES = 30;

class CartError extends AppError {
	constructor(problems) {
		super(409, problems[0].message);
		this.details = problems; // sent to the client by errorHandler
	}
}

async function findActiveStore(slug) {
	const store = await Store.findOne({ slug, status: "active" }).select(
		"_id name slug delivery payments",
	);
	if (!store) throw new AppError(404, "Store not found");
	return store;
}

export function deliveryFeeFor(store, subtotal) {
	const fee = store.delivery?.fee ?? 0;
	const freeOver = store.delivery?.freeOver;
	if (freeOver !== null && freeOver !== undefined && subtotal >= freeOver) return 0;
	return fee;
}

// Payment methods a customer can pick right now for this store.
export function availablePayments(store) {
	return {
		cod: store.payments?.cod !== false,
		card: Boolean(store.payments?.card) && stripeEnabled(),
	};
}

// Same product (and variant) twice in the cart -> one line with the quantities added.
function mergeItems(items) {
	const byKey = new Map();
	for (const { productId, variantId = null, quantity } of items) {
		const key = `${productId.toLowerCase()}:${(variantId ?? "").toLowerCase()}`;
		const prev = byKey.get(key);
		byKey.set(key, { productId: productId.toLowerCase(), variantId: variantId?.toLowerCase() ?? null, quantity: (prev?.quantity ?? 0) + quantity });
	}
	return [...byKey.values()];
}

// Stock filter/update for one order line: the variant's stock, or the product's.
function stockTake(line, storeId, quantity) {
	if (line.variantId) {
		return {
			filter: {
				_id: line.productId,
				storeId,
				isActive: true,
				variants: { $elemMatch: { _id: line.variantId, isActive: true, stock: { $gte: quantity } } },
			},
			update: { $inc: { "variants.$.stock": -quantity, stock: -quantity } },
		};
	}
	return {
		filter: { _id: line.productId, storeId, isActive: true, stock: { $gte: quantity } },
		update: { $inc: { stock: -quantity } },
	};
}

// Puts units back for one order item (variant-aware).
export async function restockItem(item, storeId, session) {
	if (item.variantId) {
		await Product.updateOne(
			{ _id: item.productId, storeId, "variants._id": item.variantId },
			{ $inc: { "variants.$.stock": item.quantity, stock: item.quantity } },
			{ session },
		);
	} else {
		await Product.updateOne({ _id: item.productId, storeId }, { $inc: { stock: item.quantity } }, { session });
	}
}

// Prices always come from the database, never from the browser.
// Returns lines with current price and stock, plus problems the customer must fix.
export async function priceCart(store, items, { couponCode } = {}) {
	const merged = mergeItems(items);
	const products = await Product.find({
		_id: { $in: merged.map((i) => i.productId) },
		storeId: store._id,
		isActive: true,
	});
	const byId = new Map(products.map((p) => [String(p._id), p]));

	const lines = [];
	const problems = [];
	for (const { productId, variantId, quantity } of merged) {
		const p = byId.get(productId);
		const gone = { productId, variantId, message: "A product in your cart is no longer available" };
		if (!p) {
			problems.push(gone);
			continue;
		}
		let variant = null;
		if (p.variants?.length) {
			variant = variantId ? p.variants.find((v) => String(v._id) === variantId && v.isActive) : null;
			if (!variant) {
				problems.push(variantId ? gone : { productId, variantId, message: `Choose an option for ${p.name}` });
				continue;
			}
		} else if (variantId) {
			problems.push(gone);
			continue;
		}
		const title = variant ? variant.values.join(" / ") : null;
		const label = title ? `${p.name} (${title})` : p.name;
		const stock = variant ? variant.stock : p.stock;
		const price = variant ? variant.price : p.price;
		if (stock < quantity) {
			problems.push({
				productId,
				variantId,
				available: stock,
				message: stock === 0 ? `${label} is sold out` : `Only ${stock} of ${label} left in stock`,
			});
		}
		lines.push({
			productId: p._id,
			variantId: variant ? variant._id : null,
			variantTitle: title,
			name: p.name,
			sku: (variant ? variant.sku : p.sku) ?? null,
			image: p.images[0]?.url ?? null,
			price,
			quantity,
			stock,
			lineTotal: price * quantity,
		});
	}
	const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
	const coupon = couponCode ? await evaluateCoupon(store._id, couponCode, subtotal) : null;
	const discount = coupon && !coupon.error ? coupon.discount : 0;
	// Free-delivery threshold is checked on what the customer actually pays for goods.
	let deliveryFee = lines.length ? deliveryFeeFor(store, subtotal - discount) : 0;
	if (coupon?.freeDelivery) deliveryFee = 0;
	return {
		lines,
		problems,
		subtotal,
		discount,
		coupon,
		deliveryFee,
		total: subtotal - discount + deliveryFee,
	};
}

// Coupon info safe to send to the shopper.
function couponResult(coupon, discount) {
	if (!coupon) return null;
	if (coupon.error) return { code: coupon.code, valid: false, message: coupon.error };
	return { code: coupon.code, valid: true, discount, freeDelivery: coupon.freeDelivery };
}

// Public: current prices and stock for a cart (the cart page calls this).
export async function quoteCart(slug, items, couponCode) {
	const store = await findActiveStore(slug);
	const q = await priceCart(store, items, { couponCode });
	return {
		items: q.lines.map((l) => ({
			productId: String(l.productId),
			variantId: l.variantId ? String(l.variantId) : null,
			variantTitle: l.variantTitle,
			name: l.name,
			image: l.image,
			price: l.price,
			quantity: l.quantity,
			available: l.stock,
			lineTotal: l.lineTotal,
		})),
		problems: q.problems,
		subtotal: q.subtotal,
		discount: q.discount,
		coupon: couponResult(q.coupon, q.discount),
		deliveryFee: q.deliveryFee,
		total: q.total,
		freeDeliveryOver: store.delivery?.freeOver ?? null,
		payments: availablePayments(store),
	};
}

// The one place orders are written. Stock is reserved in the same transaction
// with a conditional update, so two buyers can never take the last unit twice.
async function createOrder(store, priced, fields) {
	if (priced.problems.length) throw new CartError(priced.problems);
	if (priced.coupon?.error) throw new AppError(400, priced.coupon.error);
	const couponId = priced.coupon?.coupon?._id ?? null;
	const accessToken = randomBytes(24).toString("hex");
	const session = await mongoose.startSession();
	let order;
	try {
		await session.withTransaction(async () => {
			for (const line of priced.lines) {
				const { filter, update } = stockTake(line, store._id, line.quantity);
				const taken = await Product.updateOne(filter, update, { session });
				if (taken.modifiedCount !== 1) {
					const label = line.variantTitle ? `${line.name} (${line.variantTitle})` : line.name;
					throw new CartError([
						{
							productId: String(line.productId),
							variantId: line.variantId ? String(line.variantId) : null,
							message: `${label} just sold out`,
						},
					]);
				}
			}
			if (couponId) await useCoupon(couponId, session);
			const counter = await Store.findOneAndUpdate(
				{ _id: store._id },
				{ $inc: { orderSeq: 1 } },
				{ session, new: true, projection: { orderSeq: 1 } },
			);
			[order] = await Order.create(
				[
					{
						storeId: store._id,
						orderNumber: counter.orderSeq,
						items: priced.lines.map(({ stock: _stock, ...l }) => l),
						subtotal: priced.subtotal,
						discount: priced.discount ?? 0,
						coupon: couponId ? { code: priced.coupon.code, couponId } : null,
						deliveryFee: priced.deliveryFee,
						total: priced.subtotal - (priced.discount ?? 0) + priced.deliveryFee,
						statusHistory: [{ status: fields.status ?? "pending", note: fields.note ?? "" }],
						accessToken,
						...fields,
					},
				],
				{ session },
			);
		});
	} finally {
		await session.endSession();
	}
	return { order, accessToken };
}

// Puts reserved stock back and closes the order (used by cancel and by unpaid card orders).
async function cancelWithRestock(order, note, session) {
	for (const item of order.items) await restockItem(item, order.storeId, session);
	// A cancelled order gives its coupon use back.
	await releaseCoupon(order.coupon?.couponId, session);
	order.status = "cancelled";
	order.statusHistory.push({ status: "cancelled", note });
	await order.save({ session });
}

function storefrontUrl(path) {
	return `${env.STOREFRONT_URL.replace(/\/$/, "")}${path}`;
}

async function startCardPayment(store, order, accessToken, customerEmail) {
	const stripe = getStripe();
	const orderPath = `/${store.slug}/orders/${order._id}?token=${accessToken}`;
	const lineItems = order.items.map((i) => ({
		quantity: i.quantity,
		price_data: {
			currency: "pkr",
			unit_amount: i.price, // paisa: PKR has two decimals in Stripe
			product_data: {
				name: i.variantTitle ? `${i.name} (${i.variantTitle})` : i.name,
				...(i.image ? { images: [i.image] } : {}),
			},
		},
	}));
	if (order.deliveryFee > 0) {
		lineItems.push({
			quantity: 1,
			price_data: { currency: "pkr", unit_amount: order.deliveryFee, product_data: { name: "Delivery" } },
		});
	}
	// Stripe needs the discount as a one-off Stripe coupon.
	let discounts;
	if (order.discount > 0) {
		const c = await stripe.coupons.create({
			amount_off: order.discount,
			currency: "pkr",
			duration: "once",
			name: `Code ${order.coupon?.code ?? ""}`.trim(),
		});
		discounts = [{ coupon: c.id }];
	}
	// ui_mode "elements": the card form shows inside our own checkout page
	// (Stripe Payment Element), not on Stripe's hosted page.
	const session = await stripe.checkout.sessions.create({
		mode: "payment",
		ui_mode: "elements",
		line_items: lineItems,
		...(discounts ? { discounts } : {}),
		...(customerEmail ? { customer_email: customerEmail } : {}),
		client_reference_id: String(order._id),
		metadata: { orderId: String(order._id), storeId: String(store._id) },
		// Only used when a bank needs an extra check (3-D Secure) on another page.
		return_url: storefrontUrl(`${orderPath}&paid=1`),
		expires_at: Math.floor(Date.now() / 1000) + CARD_SESSION_MINUTES * 60,
	});
	order.stripeSessionId = session.id;
	await order.save();
	return session.client_secret;
}

// Public: place an order. COD orders are confirmed at once; card orders wait for Stripe.
export async function placeOrder(slug, { items, customer, paymentMethod, cartToken, couponCode }, { customerId = null } = {}) {
	const store = await findActiveStore(slug);
	const allowed = availablePayments(store);
	if (!allowed[paymentMethod]) {
		throw new AppError(400, paymentMethod === "card" ? "Card payment is not available for this store" : "Cash on delivery is not available for this store");
	}
	const priced = await priceCart(store, items, { couponCode });
	const isCard = paymentMethod === "card";
	if (isCard && !customer.email) throw new AppError(400, "Enter your email to pay by card (your receipt is sent there)");
	const { order, accessToken } = await createOrder(store, priced, {
		customer,
		customerId,
		paymentMethod,
		status: isCard ? "awaiting_payment" : "pending",
		source: "online",
	});

	let cardPayment = null;
	if (isCard) {
		try {
			const clientSecret = await startCardPayment(store, order, accessToken, customer.email);
			cardPayment = { clientSecret, publishableKey: env.STRIPE_PUBLISHABLE_KEY ?? null };
		} catch (err) {
			logger.error({ err, orderId: order._id }, "stripe checkout session failed");
			await cancelUnpaid(order, "Card payment could not start");
			throw new AppError(502, "Card payment is not available right now. Please try again or use cash on delivery.");
		}
	}
	if (cartToken) {
		await CheckoutAttempt.updateOne(
			{ storeId: store._id, token: cartToken },
			{ $set: { converted: true, orderId: order._id } },
		);
	}
	logger.info({ storeId: store._id, orderId: order._id, paymentMethod }, "order placed");
	return { order, accessToken, cardPayment };
}

async function cancelUnpaid(order, note) {
	const session = await mongoose.startSession();
	try {
		await session.withTransaction(async () => {
			const fresh = await Order.findOne({ _id: order._id, status: "awaiting_payment" }).session(session);
			if (fresh) await cancelWithRestock(fresh, note, session);
		});
	} finally {
		await session.endSession();
	}
	// The cart counts as abandoned again, so the seller can follow up.
	await CheckoutAttempt.updateOne({ orderId: order._id }, { $set: { converted: false, orderId: null } });
}

async function markCardPaid(order, paymentIntentId) {
	const updated = await Order.findOneAndUpdate(
		{ _id: order._id, status: "awaiting_payment" },
		{
			$set: { status: "pending", paymentStatus: "paid", stripePaymentIntentId: paymentIntentId ?? null },
			$push: { statusHistory: { status: "pending", note: "Paid by card" } },
		},
		{ new: true },
	);
	if (updated) logger.info({ orderId: order._id }, "card payment received");
	return updated ?? (await Order.findById(order._id));
}

// Asks Stripe what happened to a waiting card order: paid, expired, or still open.
// Lets the app work without webhooks in local development.
export async function syncCardOrder(order) {
	if (order.status !== "awaiting_payment" || !order.stripeSessionId || !stripeEnabled()) return order;
	const session = await getStripe().checkout.sessions.retrieve(order.stripeSessionId);
	if (session.payment_status === "paid") return markCardPaid(order, session.payment_intent);
	if (session.status === "expired") {
		await cancelUnpaid(order, "Card payment not completed");
		return Order.findById(order._id);
	}
	return order;
}

// Stripe webhook events (signature already checked by the controller).
export async function handleStripeEvent(event) {
	const session = event.data?.object;
	if (!session?.id) return;
	const order = await Order.findOne({ stripeSessionId: session.id });
	if (!order) return;
	if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
		if (session.payment_status === "paid") await markCardPaid(order, session.payment_intent);
	} else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
		await cancelUnpaid(order, "Card payment not completed");
	}
}

function sameToken(a, b) {
	const x = Buffer.from(String(a ?? ""));
	const y = Buffer.from(String(b ?? ""));
	return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

// Public: the customer's confirmation page. Needs the secret token from checkout.
export async function getPublicOrder(slug, id, token) {
	const store = await Store.findOne({ slug, status: "active" }).select("_id");
	if (!store || !mongoose.isValidObjectId(id)) throw new AppError(404, "Order not found");
	const order = await Order.findOne({ _id: id, storeId: store._id }).select("+accessToken");
	if (!order || !sameToken(order.accessToken, token)) throw new AppError(404, "Order not found");
	return syncCardOrder(order);
}

// Public: customer came back from Stripe without paying. Close the Stripe session
// and release the held stock right away instead of waiting 30 minutes.
export async function abandonCardPayment(slug, id, token) {
	const order = await getPublicOrder(slug, id, token);
	if (order.status !== "awaiting_payment") return order;
	try {
		await getStripe()?.checkout.sessions.expire(order.stripeSessionId);
	} catch (err) {
		logger.warn({ err, orderId: order._id }, "could not expire stripe session");
	}
	await cancelUnpaid(order, "Customer left card payment");
	return Order.findById(order._id);
}

// ---------- Seller side ----------

function escapeRegex(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Card orders left unpaid past their Stripe session are cancelled when the seller looks.
async function settleStaleCardOrders(storeId) {
	if (!stripeEnabled()) return;
	const cutoff = new Date(Date.now() - (CARD_SESSION_MINUTES + 1) * 60 * 1000);
	const stale = await Order.find({ storeId, status: "awaiting_payment", createdAt: { $lt: cutoff } }).limit(20);
	for (const order of stale) {
		try {
			await syncCardOrder(order);
		} catch (err) {
			logger.warn({ err, orderId: order._id }, "could not check card order");
		}
	}
}

export async function listOrders({ storeId, status, q, page, limit }) {
	await settleStaleCardOrders(storeId);
	// Orders still waiting for card payment are not real orders yet.
	const filter = { storeId, status: status || { $ne: "awaiting_payment" } };
	if (q) {
		const or = [
			{ "customer.name": { $regex: escapeRegex(q), $options: "i" } },
			{ "customer.phone": { $regex: escapeRegex(q.replace(/[\s-]/g, "")) } },
		];
		const n = Number(q.replace(/^#/, ""));
		if (Number.isInteger(n) && n > 0) or.push({ orderNumber: n });
		filter.$or = or;
	}
	const [items, total] = await Promise.all([
		Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
		Order.countDocuments(filter),
	]);
	return { items, total };
}

export async function countOrdersByStatus(storeId) {
	const rows = await Order.aggregate([
		{ $match: { storeId: new mongoose.Types.ObjectId(String(storeId)) } },
		{ $group: { _id: "$status", count: { $sum: 1 } } },
	]);
	const counts = { all: 0, pending: 0, accepted: 0, shipped: 0, delivered: 0, cancelled: 0 };
	for (const r of rows) {
		if (r._id === "awaiting_payment") continue;
		counts[r._id] = r.count;
		counts.all += r.count;
	}
	return counts;
}

export async function getOrder(storeId, id) {
	const order = mongoose.isValidObjectId(id) ? await Order.findOne({ _id: id, storeId }) : null;
	if (!order) throw new AppError(404, "Order not found");
	return order;
}

// Moves an order forward. Cancelling puts the stock back; delivering a COD order marks it paid.
export async function updateOrderStatus(storeId, id, { status, note }) {
	const session = await mongoose.startSession();
	let order;
	try {
		await session.withTransaction(async () => {
			order = mongoose.isValidObjectId(id) ? await Order.findOne({ _id: id, storeId }).session(session) : null;
			if (!order) throw new AppError(404, "Order not found");
			if (!NEXT_STATUS[order.status].includes(status)) {
				throw new AppError(400, `A ${order.status.replace("_", " ")} order cannot be marked ${status}`);
			}
			if (status === "cancelled") {
				await cancelWithRestock(order, note, session);
				return;
			}
			if (status === "delivered" && order.paymentMethod === "cod") order.paymentStatus = "paid";
			order.status = status;
			order.statusHistory.push({ status, note });
			await order.save({ session });
		});
	} finally {
		await session.endSession();
	}
	// A paid card order that gets cancelled is refunded in full through Stripe.
	if (status === "cancelled" && order.paymentMethod === "card" && order.paymentStatus === "paid") {
		if (order.stripePaymentIntentId && stripeEnabled()) {
			await getStripe().refunds.create({ payment_intent: order.stripePaymentIntentId });
			order.paymentStatus = "refunded";
			order.statusHistory.push({ status: "cancelled", note: "Card payment refunded" });
			await order.save();
		}
	}
	logger.info({ storeId, orderId: order._id, status }, "order status changed");
	return order;
}

// Seller creates an order for a phone/WhatsApp sale. paid = money already received.
export async function createManualOrder(storeId, { items, customer, paid, deliveryFee, note }) {
	const store = await Store.findById(storeId).select("_id name slug delivery payments status");
	if (!store) throw new AppError(404, "Store not found");
	const priced = await priceCart(store, items);
	if (deliveryFee !== undefined && deliveryFee !== null) priced.deliveryFee = deliveryFee;
	const { order } = await createOrder(store, priced, {
		customer,
		paymentMethod: paid ? "manual" : "cod",
		paymentStatus: paid ? "paid" : "unpaid",
		status: "pending",
		source: "manual",
		note: note || "Created by the store",
	});
	return order;
}

// ---------- Returns ----------

const RETURN_FLOW = {
	requested: ["approved", "rejected"],
	approved: ["received", "rejected"],
	received: ["refunded"],
	rejected: [],
	refunded: [],
};

function deliveredAt(order) {
	const h = [...order.statusHistory].reverse().find((x) => x.status === "delivered");
	return h?.at ?? null;
}

// Customer asks to return a delivered order within the store's return window.
export async function requestReturn(store, customerId, orderId, reason) {
	const order = mongoose.isValidObjectId(orderId)
		? await Order.findOne({ _id: orderId, storeId: store._id, customerId })
		: null;
	if (!order) throw new AppError(404, "Order not found");
	if (order.status !== "delivered") throw new AppError(400, "Only delivered orders can be returned");
	if (order.return) throw new AppError(409, "A return was already requested for this order");
	const days = store.returnDays ?? 7;
	if (days === 0) throw new AppError(400, "This store does not accept returns");
	const at = deliveredAt(order);
	if (!at || Date.now() - at.getTime() > days * 24 * 60 * 60 * 1000) {
		throw new AppError(400, `Returns are accepted within ${days} days of delivery`);
	}
	order.return = { status: "requested", reason, requestedAt: new Date(), updatedAt: new Date() };
	await order.save();
	return order;
}

// Seller moves a return along: approve/reject -> received (stock back) -> refunded.
export async function updateReturn(storeId, orderId, { status, note, refundAmount }) {
	const order = await getOrder(storeId, orderId);
	if (!order.return) throw new AppError(404, "This order has no return");
	if (!RETURN_FLOW[order.return.status].includes(status)) {
		throw new AppError(400, `A ${order.return.status} return cannot be marked ${status}`);
	}
	if (status === "received") {
		for (const item of order.items) await restockItem(item, storeId);
	}
	if (status === "refunded") {
		const amount = refundAmount ?? order.total;
		if (!Number.isInteger(amount) || amount <= 0 || amount > order.total) {
			throw new AppError(400, "Refund amount must be between Rs 0.01 and the order total");
		}
		if (order.paymentMethod === "card" && order.stripePaymentIntentId) {
			if (!stripeEnabled()) throw new AppError(400, "Stripe is not configured, refund the card manually");
			await getStripe().refunds.create({ payment_intent: order.stripePaymentIntentId, amount });
		}
		order.return.refundAmount = amount;
		if (amount === order.total) order.paymentStatus = "refunded";
	}
	order.return.status = status;
	order.return.sellerNote = note ?? order.return.sellerNote;
	order.return.updatedAt = new Date();
	order.markModified("return");
	await order.save();
	logger.info({ storeId, orderId: order._id, status }, "return updated");
	return order;
}

export async function listReturns({ storeId, status, page, limit }) {
	const filter = { storeId, return: { $ne: null } };
	if (status) filter["return.status"] = status;
	const [items, total] = await Promise.all([
		Order.find(filter).sort({ "return.updatedAt": -1 }).skip((page - 1) * limit).limit(limit),
		Order.countDocuments(filter),
	]);
	return { items, total };
}

// ---------- Settings ----------

export async function getDelivery(storeId) {
	const store = await Store.findById(storeId).select("delivery");
	if (!store) throw new AppError(404, "Store not found");
	return { fee: store.delivery?.fee ?? 0, freeOver: store.delivery?.freeOver ?? null };
}

export async function saveDelivery(storeId, delivery) {
	const store = await Store.findById(storeId);
	if (!store) throw new AppError(404, "Store not found");
	store.delivery = delivery;
	await store.save();
	return { fee: store.delivery.fee, freeOver: store.delivery.freeOver ?? null };
}

export { NEXT_STATUS, RETURN_FLOW };
