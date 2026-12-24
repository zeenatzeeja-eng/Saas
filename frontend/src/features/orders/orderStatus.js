// Tabs on the orders list, in the order a seller works through them.
export const STATUS_TABS = [
	{ key: "", label: "All", countKey: "all" },
	{ key: "pending", label: "New", countKey: "pending" },
	{ key: "accepted", label: "Accepted", countKey: "accepted" },
	{ key: "shipped", label: "Shipped", countKey: "shipped" },
	{ key: "delivered", label: "Delivered", countKey: "delivered" },
	{ key: "cancelled", label: "Cancelled", countKey: "cancelled" },
];

export const STATUS_LABEL = {
	awaiting_payment: "Awaiting payment",
	pending: "New",
	accepted: "Accepted",
	shipped: "Shipped",
	delivered: "Delivered",
	cancelled: "Cancelled",
};

// Badge tone for each status (see components/ui Badge).
export const STATUS_TONE = {
	awaiting_payment: "neutral",
	pending: "warning",
	accepted: "info",
	shipped: "brand",
	delivered: "success",
	cancelled: "neutral",
};

// The main next step for each status, shown as the primary button.
export const NEXT_ACTION = {
	pending: { status: "accepted", label: "Accept order" },
	accepted: { status: "shipped", label: "Mark as shipped" },
	shipped: { status: "delivered", label: "Mark as delivered" },
};

export const CAN_CANCEL = ["pending", "accepted", "shipped"];

export const PAYMENT_LABEL = { cod: "Cash on delivery", card: "Card", manual: "Paid to store" };

export const RETURN_LABEL = {
	requested: "Return requested",
	approved: "Return approved",
	rejected: "Return rejected",
	received: "Items received",
	refunded: "Refunded",
};

export const RETURN_TONE = {
	requested: "warning",
	approved: "info",
	rejected: "neutral",
	received: "brand",
	refunded: "success",
};

// Seller's next step on a return, with the button text.
export const RETURN_ACTIONS = {
	requested: [
		{ status: "approved", label: "Approve return", variant: "primary" },
		{ status: "rejected", label: "Reject", variant: "danger-outline" },
	],
	approved: [
		{ status: "received", label: "Mark items received", variant: "primary" },
		{ status: "rejected", label: "Reject", variant: "danger-outline" },
	],
	received: [{ status: "refunded", label: "Refund customer", variant: "primary" }],
};

export { formatRs } from "@/features/products/productStatus";

// Fixed time zone so the server and the browser show the same date.
export function formatDate(iso, withTime = false) {
	return new Date(iso).toLocaleString("en-PK", {
		day: "numeric",
		month: "short",
		year: "numeric",
		...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
		timeZone: "Asia/Karachi",
	});
}

// wa.me link for a Pakistani or international number: 0300... -> 92300...
export function whatsappLink(phone, text) {
	let digits = phone.replace(/\D/g, "");
	if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
	return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
