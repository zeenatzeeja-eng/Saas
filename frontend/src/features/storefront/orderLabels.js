// Shopper-facing wording for order and return states.
export const SHOPPER_STATUS = {
	awaiting_payment: "Waiting for payment",
	pending: "Received",
	accepted: "Confirmed",
	shipped: "On the way",
	delivered: "Delivered",
	cancelled: "Cancelled",
};

export const RETURN_TEXT = {
	requested: "Return requested — the store will reply soon",
	approved: "Return approved — please send the items back",
	rejected: "Return declined by the store",
	received: "Items received — refund on the way",
	refunded: "Refunded",
};

export function shortDate(iso) {
	return new Date(iso).toLocaleDateString("en-PK", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "Asia/Karachi",
	});
}
