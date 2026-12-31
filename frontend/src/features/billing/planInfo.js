// Labels for plan rules (backend: src/config/plans.js). Design: docs/premium-plans.md.

export const LIMIT_INFO = [
	{ key: "maxProducts", label: "Products", canBeUnlimited: true },
	{ key: "aiCredits", label: "AI credits per month" },
	{ key: "staffSeats", label: "Staff accounts", later: true },
];

// later = built in phase 2 or 3; the switch can already be set.
export const FEATURE_INFO = [
	{ key: "premiumThemes", label: "Premium themes" },
	{ key: "removeBranding", label: "Remove \"Powered by\" badge" },
	{ key: "tracking", label: "Facebook Pixel and Google Analytics" },
	{ key: "abandonedCartEmails", label: "Automatic abandoned-cart emails", later: true },
	{ key: "advancedReports", label: "Advanced reports and CSV export", later: true },
	{ key: "productReviews", label: "Product reviews with photos", later: true },
	{ key: "customDomain", label: "Custom domain", later: true },
];

// null = unlimited (Business products).
export const isUnlimited = (value) => value === null;
export const formatLimit = (value) => (isUnlimited(value) ? "Unlimited" : String(value));
